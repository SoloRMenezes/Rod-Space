#import <Foundation/Foundation.h>
#import <dlfcn.h>
#import "TrackpadBridge.h"

typedef struct { float x, y; } MTPoint;
typedef struct { MTPoint position, velocity; } MTVector;
typedef struct {
    int frame; double timestamp; int identifier; int state; int fingerId; int handId;
    MTVector normalizedPosition; float total; float pressure; float angle;
    float majorAxis; float minorAxis; MTVector absolutePosition;
    int field14; int field15; float density;
} MTTouch;
typedef void *MTDeviceRef;
typedef void (*MTFrameCallback)(MTDeviceRef, MTTouch[], int, double, int);
typedef MTDeviceRef (*CreateDefaultFn)(void);
typedef void (*DeviceReleaseFn)(MTDeviceRef);
typedef void (*ContactCallbackFn)(MTDeviceRef, MTFrameCallback);
typedef int (*DeviceActionFn)(MTDeviceRef, int);
typedef int (*StopActionFn)(MTDeviceRef);

static void *libraryHandle = NULL;
static MTDeviceRef device = NULL;
static RSTrackpadCallback receiver = NULL;
static CreateDefaultFn createDefault = NULL;
static DeviceReleaseFn deviceRelease = NULL;
static ContactCallbackFn registerFrame = NULL, unregisterFrame = NULL;
static DeviceActionFn startDevice = NULL;
static StopActionFn stopDevice = NULL;

static void frameCallback(MTDeviceRef ignored, MTTouch touches[], int count, double timestamp, int frame) {
    @autoreleasepool {
        NSMutableArray *items = [NSMutableArray arrayWithCapacity:MAX(0, count)];
        for (int i=0; i<count; i++) {
            MTTouch t=touches[i];
            if (t.state < 3 || t.state > 4) continue;
            [items addObject:@{
                @"id": @(t.identifier),
                @"x": @(t.normalizedPosition.position.x),
                @"y": @(t.normalizedPosition.position.y),
                @"pressure": @(t.pressure)
            }];
        }
        NSData *data = [NSJSONSerialization dataWithJSONObject:items options:0 error:nil];
        if (!data || !receiver) return;
        NSString *json = [[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding];
        if (json) receiver(json.UTF8String);
    }
}

void RSStartTrackpad(RSTrackpadCallback callback) {
    receiver = callback;
    if (device) return;
    libraryHandle = dlopen("/System/Library/PrivateFrameworks/MultitouchSupport.framework/MultitouchSupport", RTLD_NOW | RTLD_LOCAL);
    if (!libraryHandle) { NSLog(@"RodSpace trackpad: framework unavailable"); return; }
    createDefault = (CreateDefaultFn)dlsym(libraryHandle, "MTDeviceCreateDefault");
    deviceRelease = (DeviceReleaseFn)dlsym(libraryHandle, "MTDeviceRelease");
    registerFrame = (ContactCallbackFn)dlsym(libraryHandle, "MTRegisterContactFrameCallback");
    unregisterFrame = (ContactCallbackFn)dlsym(libraryHandle, "MTUnregisterContactFrameCallback");
    startDevice = (DeviceActionFn)dlsym(libraryHandle, "MTDeviceStart");
    stopDevice = (StopActionFn)dlsym(libraryHandle, "MTDeviceStop");
    if (!createDefault || !deviceRelease || !registerFrame || !unregisterFrame || !startDevice || !stopDevice) {
        NSLog(@"RodSpace trackpad: required multitouch symbols unavailable");
        return;
    }
    device = createDefault();
    if (!device) { NSLog(@"RodSpace trackpad: no internal device available"); return; }
    registerFrame(device, frameCallback);
    startDevice(device, 0);
}

void RSStopTrackpad(void) {
    if (device) {
        stopDevice(device);
        unregisterFrame(device, frameCallback);
        deviceRelease(device);
        device = NULL;
    }
    receiver = NULL;
    if (libraryHandle) { dlclose(libraryHandle); libraryHandle = NULL; }
}
