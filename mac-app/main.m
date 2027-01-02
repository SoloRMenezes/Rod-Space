#import <Cocoa/Cocoa.h>
#import <CoreGraphics/CoreGraphics.h>
#import <Network/Network.h>
#import <WebKit/WebKit.h>
#import <sys/socket.h>
#import <netinet/in.h>
#import <unistd.h>
#import "TrackpadBridge.h"
#import "RodScreenTMDB.h"

static WKWebView *browser;
static NSString *siteRoot;
static NSString *const appBootstrap =
@"window.__rodSpaceMacApp=true;"
@"window.addEventListener('keydown',e=>{"
@"if(e.metaKey||e.ctrlKey||e.altKey||e.code==='Tab')return;"
@"const t=e.target;"
@"if(t?.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t?.tagName)||t?.closest?.('[contenteditable=\"true\"],[role=\"textbox\"],button,a,[role=\"button\"],[role=\"link\"]'))return;"
@"e.preventDefault();"
@"},true);"
@"(()=>{if(window.__rodSpaceMacPointerLockInstalled)return;window.__rodSpaceMacPointerLockInstalled=true;let lockedElement=null;Object.defineProperty(document,'pointerLockElement',{configurable:true,get:()=>lockedElement});Element.prototype.requestPointerLock=function(){lockedElement=this;window.webkit?.messageHandlers?.rodSpaceControls?.postMessage({type:'mouseLock',enabled:true});document.dispatchEvent(new Event('pointerlockchange'));return Promise.resolve()};document.exitPointerLock=function(){if(!lockedElement)return;lockedElement=null;window.webkit?.messageHandlers?.rodSpaceControls?.postMessage({type:'mouseLock',enabled:false});document.dispatchEvent(new Event('pointerlockchange'))};window.__rodSpaceNativePointerInput={move(dx,dy){const handler=window.__rodSpaceNativeMouse;if(handler&&typeof handler.move==='function'){handler.move(dx,dy);return}if(!lockedElement)return;lockedElement.dispatchEvent(new MouseEvent('mousemove',{bubbles:true,movementX:dx,movementY:dy,clientX:innerWidth/2,clientY:innerHeight/2}))}}})();";
static NSString *mimeType(NSString *path){NSDictionary*m=@{@"html":@"text/html; charset=utf-8",@"js":@"text/javascript",@"mjs":@"text/javascript",@"css":@"text/css",@"json":@"application/json",@"png":@"image/png",@"jpg":@"image/jpeg",@"jpeg":@"image/jpeg",@"webp":@"image/webp",@"svg":@"image/svg+xml",@"woff2":@"font/woff2",@"mp3":@"audio/mpeg",@"glb":@"model/gltf-binary"};return m[path.pathExtension.lowercaseString]?:@"application/octet-stream";}
static void RSWriteAll(int fd,const void *bytes,NSUInteger length){
    const char *p=bytes;
    while(length){ssize_t n=write(fd,p,length);if(n<=0)break;p+=n;length-=n;}
}
static void RSHandleClient(int client){
    @autoreleasepool {
        int yes=1;setsockopt(client,SOL_SOCKET,SO_NOSIGPIPE,&yes,sizeof(yes));
        char buffer[16384]={0};ssize_t size=read(client,buffer,sizeof(buffer)-1);
        if(size<=0){close(client);return;}
        NSString *request=[[NSString alloc]initWithBytes:buffer length:size encoding:NSUTF8StringEncoding];
        NSArray *parts=[[request componentsSeparatedByString:@"\r\n"].firstObject componentsSeparatedByString:@" "];
        NSString *target=parts.count>1?parts[1]:@"/";
        NSString *raw=[[[target componentsSeparatedByString:@"?"]firstObject]stringByRemovingPercentEncoding];
        NSData *body=nil;NSString *type=@"text/plain";NSInteger status=404;
        if([raw hasPrefix:@"/api/tmdb/"] && [parts.firstObject isEqual:@"GET"]){
            body=RSTMDBResponse(target,&status);type=@"application/json";
        }else if(![raw containsString:@".."] && [raw hasPrefix:@"/"]){
            NSString *relative=[raw isEqual:@"/"]?@"index.html":[raw substringFromIndex:1];
            NSString *path=[siteRoot stringByAppendingPathComponent:relative];
            BOOL isDir=NO;
            if([[NSFileManager defaultManager]fileExistsAtPath:path isDirectory:&isDir] && isDir)
                path=[path stringByAppendingPathComponent:@"index.html"];
            body=[NSData dataWithContentsOfFile:path];type=mimeType(path);status=body?200:404;
        }
        if(!body)body=[@"Not found" dataUsingEncoding:NSUTF8StringEncoding];
        NSString *reason=status==200?@"OK":status==400?@"Bad Request":status==503?@"Service Unavailable":status==502?@"Bad Gateway":@"Not Found";
        NSString *header=[NSString stringWithFormat:@"HTTP/1.1 %ld %@\r\nContent-Type: %@\r\nContent-Length: %lu\r\nCache-Control: no-cache\r\nConnection: close\r\n\r\n",(long)status,reason,type,(unsigned long)body.length];
        RSWriteAll(client,header.UTF8String,strlen(header.UTF8String));
        RSWriteAll(client,body.bytes,body.length);close(client);
    }
}
static void startServer(void){
    [NSThread detachNewThreadWithBlock:^{ @autoreleasepool {
        int server=socket(AF_INET,SOCK_STREAM,0),yes=1;
        setsockopt(server,SOL_SOCKET,SO_REUSEADDR,&yes,sizeof(yes));
        struct sockaddr_in addr={.sin_family=AF_INET,.sin_port=htons(47321),.sin_addr.s_addr=htonl(INADDR_LOOPBACK)};
        if(bind(server,(struct sockaddr*)&addr,sizeof(addr))<0 || listen(server,32)<0){close(server);return;}
        for(;;){
            int client=accept(server,NULL,NULL);if(client<0)continue;
            [NSThread detachNewThreadWithBlock:^{RSHandleClient(client);}];
        }
    }}];
}
static void trackpad(const char*json){NSString*payload=[NSString stringWithUTF8String:json];dispatch_async(dispatch_get_main_queue(),^{NSString*script=[NSString stringWithFormat:@"window.__rodSpaceNativeTrackpad?.update(%@);window.__rodSpaceNativeScale?.update(%@);",payload,payload];[browser evaluateJavaScript:script completionHandler:nil];});}
@interface AppDelegate:NSObject<NSApplicationDelegate,WKScriptMessageHandler,WKUIDelegate>@property NSWindow*window;@property NSWindow*authWindow;@property WKWebView*authPopup;@property(nonatomic) BOOL nativeMouseCaptured;@property id mouseMoveMonitor;@property dispatch_source_t mouseFlushTimer;@property(nonatomic) CGFloat pendingMouseDeltaX;@property(nonatomic) CGFloat pendingMouseDeltaY;@end
@implementation AppDelegate
-(void)applicationDidFinishLaunching:(NSNotification*)note{siteRoot=[NSBundle.mainBundle.resourcePath stringByAppendingPathComponent:@"rod-space"];startServer();WKWebViewConfiguration*config=[WKWebViewConfiguration new];config.mediaTypesRequiringUserActionForPlayback=WKAudiovisualMediaTypeNone;if(@available(macOS 12.3,*))config.preferences.elementFullscreenEnabled=YES;[config.userContentController addUserScript:[[WKUserScript alloc]initWithSource:appBootstrap injectionTime:WKUserScriptInjectionTimeAtDocumentStart forMainFrameOnly:NO]];[config.userContentController addScriptMessageHandler:self name:@"rodSpaceControls"];browser=[[WKWebView alloc]initWithFrame:NSZeroRect configuration:config];browser.UIDelegate=self;self.window=[[NSWindow alloc]initWithContentRect:NSMakeRect(0,0,1280,800) styleMask:NSWindowStyleMaskTitled|NSWindowStyleMaskClosable|NSWindowStyleMaskMiniaturizable|NSWindowStyleMaskResizable backing:NSBackingStoreBuffered defer:NO];self.window.title=@"Rod Space";self.window.contentView=browser;[self.window center];[self.window makeKeyAndOrderFront:nil];[browser loadRequest:[NSURLRequest requestWithURL:[NSURL URLWithString:@"http://127.0.0.1:47321/index.html"]]];RSStartTrackpad(trackpad);[NSApp activateIgnoringOtherApps:YES];}
// Firebase signInWithPopup opens a target=_blank window. WKWebView blocks that
// by default unless its UI delegate supplies a second web view.
-(WKWebView*)webView:(WKWebView*)webView createWebViewWithConfiguration:(WKWebViewConfiguration*)configuration forNavigationAction:(WKNavigationAction*)navigationAction windowFeatures:(WKWindowFeatures*)windowFeatures{
 if(navigationAction.targetFrame.isMainFrame)return nil;
 [self.authWindow close];
 self.authPopup=[[WKWebView alloc]initWithFrame:NSZeroRect configuration:configuration];
 self.authPopup.UIDelegate=self;
 self.authWindow=[[NSWindow alloc]initWithContentRect:NSMakeRect(0,0,520,720) styleMask:NSWindowStyleMaskTitled|NSWindowStyleMaskClosable|NSWindowStyleMaskMiniaturizable backing:NSBackingStoreBuffered defer:NO];
 self.authWindow.title=@"Sign in to Rod Space";self.authWindow.contentView=self.authPopup;[self.authWindow center];[self.authWindow makeKeyAndOrderFront:nil];
 return self.authPopup;
}
-(void)webViewDidClose:(WKWebView*)webView{if(webView==self.authPopup){[self.authWindow close];self.authPopup=nil;self.authWindow=nil;}}
-(void)userContentController:(WKUserContentController*)controller didReceiveScriptMessage:(WKScriptMessage*)message{if(![message.name isEqualToString:@"rodSpaceControls"]||![message.body isKindOfClass:NSDictionary.class])return;NSDictionary*body=message.body;if([body[@"type"] isEqual:@"mouseLock"]) [self setMouseLocked:[body[@"enabled"] boolValue]];}
-(void)flushMouseMovement{if(!self.nativeMouseCaptured||(!self.pendingMouseDeltaX&&!self.pendingMouseDeltaY)||!browser)return;CGFloat dx=self.pendingMouseDeltaX,dy=self.pendingMouseDeltaY;self.pendingMouseDeltaX=0;self.pendingMouseDeltaY=0;NSString*script=[NSString stringWithFormat:@"window.__rodSpaceNativePointerInput?.move(%.4f, %.4f);",dx,dy];[browser evaluateJavaScript:script completionHandler:nil];}
-(void)setMouseLocked:(BOOL)locked{if(self.nativeMouseCaptured==locked)return;if(locked){self.nativeMouseCaptured=YES;self.pendingMouseDeltaX=self.pendingMouseDeltaY=0;CGAssociateMouseAndMouseCursorPosition(false);[NSCursor hide];__weak AppDelegate*weakSelf=self;self.mouseMoveMonitor=[NSEvent addLocalMonitorForEventsMatchingMask:NSEventMaskMouseMoved handler:^NSEvent*(NSEvent*event){AppDelegate*strongSelf=weakSelf;if(!strongSelf||!strongSelf.nativeMouseCaptured)return event;strongSelf.pendingMouseDeltaX+=event.deltaX;strongSelf.pendingMouseDeltaY+=event.deltaY;return nil;}];self.mouseFlushTimer=dispatch_source_create(DISPATCH_SOURCE_TYPE_TIMER,0,0,dispatch_get_main_queue());dispatch_source_set_timer(self.mouseFlushTimer,dispatch_time(DISPATCH_TIME_NOW,0),NSEC_PER_SEC/60,NSEC_PER_SEC/120);dispatch_source_set_event_handler(self.mouseFlushTimer,^{[weakSelf flushMouseMovement];});dispatch_resume(self.mouseFlushTimer);}else{self.nativeMouseCaptured=NO;if(self.mouseMoveMonitor){[NSEvent removeMonitor:self.mouseMoveMonitor];self.mouseMoveMonitor=nil;}if(self.mouseFlushTimer){dispatch_source_cancel(self.mouseFlushTimer);self.mouseFlushTimer=nil;}self.pendingMouseDeltaX=self.pendingMouseDeltaY=0;CGAssociateMouseAndMouseCursorPosition(true);[NSCursor unhide];}}
-(void)applicationWillTerminate:(NSNotification*)note{[self setMouseLocked:NO];RSStopTrackpad();}-(BOOL)applicationShouldTerminateAfterLastWindowClosed:(NSApplication*)sender{return YES;}
@end
int main(int argc,const char*argv[]){@autoreleasepool{NSApplication*app=NSApplication.sharedApplication;AppDelegate*delegate=[AppDelegate new];app.delegate=delegate;[app setActivationPolicy:NSApplicationActivationPolicyRegular];[app run];}return 0;}
