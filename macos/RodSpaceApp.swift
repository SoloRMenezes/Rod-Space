import Cocoa
import CoreGraphics
import Network
import WebKit

// The catalog, saved games, and camera share this loopback origin.
private let appPort: UInt16 = 47321

private final class LocalServer {
    private let root: URL
    private let queue = DispatchQueue(label: "com.rodspace.local-server")
    private var listener: NWListener?

    init(root: URL) {
        self.root = root.standardizedFileURL
    }

    func start(ready: @escaping () -> Void, failed: @escaping (Error) -> Void) {
        do {
            let parameters = NWParameters.tcp
            parameters.requiredLocalEndpoint = .hostPort(
                host: NWEndpoint.Host("127.0.0.1"),
                port: NWEndpoint.Port(rawValue: appPort)!
            )
            let listener = try NWListener(using: parameters)
            self.listener = listener
            listener.stateUpdateHandler = { state in
                switch state {
                case .ready:
                    DispatchQueue.main.async(execute: ready)
                case .failed(let error):
                    DispatchQueue.main.async { failed(error) }
                default:
                    break
                }
            }
            listener.newConnectionHandler = { [weak self] connection in
                self?.handle(connection)
            }
            listener.start(queue: queue)
        } catch {
            failed(error)
        }
    }

    func stop() {
        listener?.cancel()
    }

    private func handle(_ connection: NWConnection) {
        connection.start(queue: queue)
        receiveRequest(connection, accumulated: Data())
    }

    private func receiveRequest(_ connection: NWConnection, accumulated: Data) {
        connection.receive(minimumIncompleteLength: 1, maximumLength: 64 * 1024) { [weak self] data, _, complete, error in
            guard let self else { return }
            var requestData = accumulated
            if let data { requestData.append(data) }
            if requestData.range(of: Data("\r\n\r\n".utf8)) != nil {
                self.respond(to: connection, requestData: requestData)
            } else if complete || error != nil || requestData.count > 128 * 1024 {
                connection.cancel()
            } else {
                self.receiveRequest(connection, accumulated: requestData)
            }
        }
    }

    private func respond(to connection: NWConnection, requestData: Data) {
        guard let request = String(data: requestData, encoding: .utf8) else {
            sendStatus(connection, code: 400, message: "Bad Request")
            return
        }

        let lines = request.components(separatedBy: "\r\n")
        let requestParts = lines.first?.split(separator: " ") ?? []
        guard requestParts.count >= 2 else {
            sendStatus(connection, code: 400, message: "Bad Request")
            return
        }

        let method = String(requestParts[0])
        guard method == "GET" || method == "HEAD" else {
            sendStatus(connection, code: 405, message: "Method Not Allowed")
            return
        }

        let rawTarget = String(requestParts[1])
        let rawPath = rawTarget.split(separator: "?", maxSplits: 1).first.map(String.init) ?? "/"
        let decodedPath = rawPath.removingPercentEncoding ?? rawPath
        let relative = decodedPath == "/" ? "index.html" : String(decodedPath.drop(while: { $0 == "/" }))
        let fileURL = root.appendingPathComponent(relative).standardizedFileURL
        let rootPath = root.path.hasSuffix("/") ? root.path : root.path + "/"
        guard fileURL.path.hasPrefix(rootPath) else {
            sendStatus(connection, code: 403, message: "Forbidden")
            return
        }

        guard let attributes = try? FileManager.default.attributesOfItem(atPath: fileURL.path),
              let fileSizeNumber = attributes[.size] as? NSNumber,
              FileManager.default.fileExists(atPath: fileURL.path) else {
            sendNotFound(connection, method: method)
            return
        }

        let fileSize = fileSizeNumber.intValue
        let rangeHeader = lines.first { $0.lowercased().hasPrefix("range:") }
        let requestedRange = rangeHeader.flatMap { parseRange($0, fileSize: fileSize) }
        let start = requestedRange?.lowerBound ?? 0
        let end = requestedRange?.upperBound ?? max(0, fileSize - 1)
        let length = fileSize == 0 ? 0 : end - start + 1
        let status = requestedRange == nil ? "200 OK" : "206 Partial Content"
        var headers = [
            "HTTP/1.1 \(status)",
            "Content-Type: \(mimeType(for: fileURL.pathExtension))",
            "Content-Length: \(length)",
            "Accept-Ranges: bytes",
            "Cache-Control: no-cache",
            "Connection: close"
        ]
        if requestedRange != nil {
            headers.append("Content-Range: bytes \(start)-\(end)/\(fileSize)")
        }

        var response = Data((headers.joined(separator: "\r\n") + "\r\n\r\n").utf8)
        if method == "GET" && length > 0,
           let handle = try? FileHandle(forReadingFrom: fileURL) {
            try? handle.seek(toOffset: UInt64(start))
            if let body = try? handle.read(upToCount: length) { response.append(body) }
            try? handle.close()
        }
        send(connection, data: response)
    }

    private func parseRange(_ header: String, fileSize: Int) -> ClosedRange<Int>? {
        guard fileSize > 0,
              let value = header.split(separator: ":", maxSplits: 1).last?.trimmingCharacters(in: .whitespaces),
              value.hasPrefix("bytes=") else { return nil }
        let bounds = value.dropFirst(6).split(separator: "-", maxSplits: 1, omittingEmptySubsequences: false)
        guard bounds.count == 2 else { return nil }

        if bounds[0].isEmpty, let suffix = Int(bounds[1]), suffix > 0 {
            return max(0, fileSize - suffix)...(fileSize - 1)
        }
        guard let start = Int(bounds[0]), start >= 0, start < fileSize else { return nil }
        let end = bounds[1].isEmpty ? fileSize - 1 : min(Int(bounds[1]) ?? fileSize - 1, fileSize - 1)
        return start <= end ? start...end : nil
    }

    private func mimeType(for rawExtension: String) -> String {
        let types: [String: String] = [
            "css": "text/css; charset=utf-8", "gif": "image/gif", "glb": "model/gltf-binary",
            "html": "text/html; charset=utf-8", "jpeg": "image/jpeg", "jpg": "image/jpeg",
            "js": "text/javascript; charset=utf-8", "mjs": "text/javascript; charset=utf-8",
            "json": "application/json; charset=utf-8",
            "m4a": "audio/mp4", "mp3": "audio/mpeg", "mp4": "video/mp4", "ogg": "audio/ogg",
            "otf": "font/otf", "png": "image/png", "svg": "image/svg+xml", "ttf": "font/ttf",
            "txt": "text/plain; charset=utf-8", "wasm": "application/wasm", "wav": "audio/wav",
            "webm": "video/webm", "webp": "image/webp", "woff": "font/woff", "woff2": "font/woff2"
        ]
        return types[rawExtension.lowercased()] ?? "application/octet-stream"
    }

    private func sendStatus(_ connection: NWConnection, code: Int, message: String) {
        let body = Data(message.utf8)
        let header = "HTTP/1.1 \(code) \(message)\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Length: \(body.count)\r\nConnection: close\r\n\r\n"
        var response = Data(header.utf8)
        response.append(body)
        send(connection, data: response)
    }

    private func sendNotFound(_ connection: NWConnection, method: String) {
        guard let body = try? Data(contentsOf: root.appendingPathComponent("404.html")) else {
            sendStatus(connection, code: 404, message: "Not Found")
            return
        }
        let header = "HTTP/1.1 404 Not Found\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: \(body.count)\r\nCache-Control: no-cache\r\nConnection: close\r\n\r\n"
        var response = Data(header.utf8)
        if method == "GET" { response.append(body) }
        send(connection, data: response)
    }

    private func send(_ connection: NWConnection, data: Data) {
        connection.send(content: data, completion: .contentProcessed { _ in
            connection.cancel()
        })
    }
}

// The native trackpad callback is process-wide, but updates every relevant window.
private var currentRodSpaceApp: AppDelegate?
private func rodSpaceTrackpadCallback(_ raw: UnsafePointer<CChar>?) {
    guard let raw else { return }
    let payload = String(cString: raw)
    DispatchQueue.main.async {
        currentRodSpaceApp?.forwardTrackpad(payload)
    }
}

// WKWebView does not reliably deliver modifier key changes or pointer lock.
private final class VaelwynMouseBridge: NSObject, WKScriptMessageHandler {
    weak var webView: WKWebView?
    private var monitor: Any?
    private var active = false
    private var required = false
    private var locked = false
    private var controlDown = false
    private var dx: CGFloat = 0
    private var dy: CGFloat = 0
    private var flushScheduled = false

    func install(on view: WKWebView) {
        webView = view
        monitor = NSEvent.addLocalMonitorForEvents(matching: [.flagsChanged, .mouseMoved, .leftMouseDragged, .rightMouseDragged, .otherMouseDragged, .keyDown]) { [weak self] event in
            guard let self else { return event }
            if self.forwardFullscreenEscape(event) { return nil }
            if self.forwardAdminKey(event) { return nil }
            self.handle(event)
            return event
        }
    }

    // Keep the game in the native full-screen space while Escape controls its menus.
    private func forwardFullscreenEscape(_ event: NSEvent) -> Bool {
        guard event.type == .keyDown, event.keyCode == 53,
              event.modifierFlags.intersection([.command, .option, .control, .shift]).isEmpty,
              let view = webView, let window = view.window, event.window === window,
              window.isKeyWindow, window.styleMask.contains(.fullScreen), isGame(view) else { return false }
        if !event.isARepeat {
            view.evaluateJavaScript("window.__vaelwynNativeMouse?.escape()", completionHandler: nil)
        }
        return true
    }

    // Route the shortcut before WebKit handles keyboard-layout or pointer-lock events.
    private func forwardAdminKey(_ event: NSEvent) -> Bool {
        guard event.type == .keyDown, active, let view = webView,
              view.window?.isKeyWindow == true, isGame(view),
              event.modifierFlags.intersection([.command, .option, .control]).isEmpty else { return false }
        let minus = event.characters == "-" || event.characters == "−" ||
            ((event.keyCode == 27 || event.keyCode == 78) && !event.modifierFlags.contains(.shift))
        guard minus else { return false }
        if !event.isARepeat {
            view.evaluateJavaScript("window.__vaelwynNativeMouse?.admin()", completionHandler: nil)
        }
        return true
    }

    private func isGame(_ view: WKWebView) -> Bool {
        guard let url = view.url else { return false }
        return url.scheme == "http" && url.host == "127.0.0.1" &&
            url.port == Int(appPort) && url.path.hasPrefix("/vaelwyn-mini/")
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, let view = webView, message.webView === view,
              isGame(view), let body = message.body as? [String: Any],
              let type = body["type"] as? String else { return }
        if type == "active" {
            active = body["active"] as? Bool ?? false
            required = body["required"] as? Bool ?? false
            if !active { unlock() }
            else if required { lock() }
        } else if type == "lock" {
            if active { lock() }
        } else if type == "unlock" {
            unlock()
        }
    }

    private func handle(_ event: NSEvent) {
        guard let view = webView, view.window?.isKeyWindow == true, isGame(view) else { return }
        if event.type == .flagsChanged && (event.keyCode == 59 || event.keyCode == 62) {
            let down = event.modifierFlags.contains(.control)
            defer { controlDown = down }
            guard down && !controlDown && active &&
                event.modifierFlags.intersection([.command, .option, .shift]).isEmpty else { return }
            if required { return }
            if locked { unlock() } else { lock() }
        } else if locked && [.mouseMoved, .leftMouseDragged, .rightMouseDragged, .otherMouseDragged].contains(event.type) {
            dx += event.deltaX
            dy += event.deltaY
            if !flushScheduled {
                flushScheduled = true
                DispatchQueue.main.asyncAfter(deadline: .now() + .milliseconds(8)) { [weak self] in
                    guard let self = self else { return }
                    self.flushScheduled = false
                    let x = self.dx, y = self.dy
                    self.dx = 0
                    self.dy = 0
                    if self.locked && (x != 0 || y != 0) {
                        self.webView?.evaluateJavaScript("window.__vaelwynNativeMouse?.move(\(x),\(y))", completionHandler: nil)
                    }
                }
            }
        }
    }

    private func lock() {
        guard !locked, active, webView?.window?.isKeyWindow == true else { return }
        guard CGAssociateMouseAndMouseCursorPosition(0) == .success else {
            webView?.evaluateJavaScript("window.__vaelwynNativeMouse?.failed()", completionHandler: nil)
            return
        }
        locked = true
        NSCursor.hide()
        webView?.evaluateJavaScript("window.__vaelwynNativeMouse?.state(true)", completionHandler: nil)
    }

    private func unlock() {
        guard locked else { return }
        locked = false
        dx = 0
        dy = 0
        CGAssociateMouseAndMouseCursorPosition(1)
        NSCursor.unhide()
        webView?.evaluateJavaScript("window.__vaelwynNativeMouse?.state(false)", completionHandler: nil)
    }

    func deactivate() {
        active = false
        required = false
        controlDown = false
        unlock()
    }

    func stop() {
        deactivate()
        if let monitor = monitor { NSEvent.removeMonitor(monitor) }
        monitor = nil
    }
}

private final class AppDelegate: NSObject, NSApplicationDelegate, NSWindowDelegate, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
    private var windows: [NSWindow] = []
    private var mouseBridges: [ObjectIdentifier: VaelwynMouseBridge] = [:]
    private var server: LocalServer!
    private weak var mouseLockedWebView: WKWebView?
    private var mouseMoveMonitor: Any?
    private var mouseFlushTimer: DispatchSourceTimer?
    private var pendingMouseDeltaX: CGFloat = 0
    private var pendingMouseDeltaY: CGFloat = 0

    func applicationDidFinishLaunching(_ notification: Notification) {
        guard let resources = Bundle.main.resourceURL else {
            showFatal("Rod Space resources are missing.")
            return
        }

        currentRodSpaceApp = self
        RSStartTrackpad(rodSpaceTrackpadCallback)
        installWindowMenu()
        server = LocalServer(root: resources.appendingPathComponent("rod-space", isDirectory: true))
        server.start(ready: { [weak self] in self?.createWindow() }, failed: { [weak self] error in
            self?.showFatal("Rod Space could not start its local server.\n\n\(error.localizedDescription)")
        })
    }

    func applicationDockMenu(_ sender: NSApplication) -> NSMenu? {
        let menu = NSMenu()
        let newWindow = NSMenuItem(title: "New Window", action: #selector(openNewWindow(_:)), keyEquivalent: "")
        newWindow.target = self
        menu.addItem(newWindow)
        return menu
    }

    private func installWindowMenu() {
        let mainMenu = NSApp.mainMenu ?? NSMenu()
        let fileMenu = NSMenu(title: "File")
        let fileMenuItem = NSMenuItem(title: "File", action: nil, keyEquivalent: "")
        fileMenuItem.submenu = fileMenu

        let newWindow = NSMenuItem(title: "New Window", action: #selector(openNewWindow(_:)), keyEquivalent: "n")
        newWindow.keyEquivalentModifierMask = [.command]
        newWindow.target = self
        fileMenu.addItem(newWindow)

        // App-only: keep this native refresh control out of the website menus.
        let refresh = NSMenuItem(title: "Refresh", action: #selector(refreshCurrentWindow(_:)), keyEquivalent: "r")
        refresh.keyEquivalentModifierMask = [.command]
        refresh.target = self
        fileMenu.addItem(refresh)
        mainMenu.addItem(fileMenuItem)
        NSApp.mainMenu = mainMenu
    }

    @objc private func openNewWindow(_ sender: Any?) {
        createWindow()
    }

    @objc private func refreshCurrentWindow(_ sender: Any?) {
        let targetWindow = NSApp.keyWindow ?? windows.last(where: { $0.isVisible })
        guard let webView = targetWindow?.contentView as? WKWebView else { return }
        webView.reload()
    }

    @discardableResult
    private func createWindow(url: URL? = nil, configuration supplied: WKWebViewConfiguration? = nil) -> WKWebView {
        let configuration = supplied ?? WKWebViewConfiguration()
        configuration.mediaTypesRequiringUserActionForPlayback = []
        configuration.userContentController.removeScriptMessageHandler(forName: "rodSpaceControls")
        configuration.userContentController.add(self, name: "rodSpaceControls")
        configuration.userContentController.addUserScript(
            WKUserScript(source: Self.macAppBootstrap,
                         injectionTime: .atDocumentStart, forMainFrameOnly: false)
        )
        let mouseBridge = VaelwynMouseBridge()
        configuration.userContentController.removeScriptMessageHandler(forName: "vaelwynMouse")
        configuration.userContentController.add(mouseBridge, name: "vaelwynMouse")
        let webView = WKWebView(frame: .zero, configuration: configuration)
        mouseBridge.install(on: webView)
        webView.navigationDelegate = self
        webView.uiDelegate = self

        let window = NSWindow(
            contentRect: NSRect(x: 0, y: 0, width: 1440, height: 920),
            styleMask: [.titled, .closable, .miniaturizable, .resizable],
            backing: .buffered,
            defer: false
        )
        window.title = "Rod Space"
        window.minSize = NSSize(width: 760, height: 520)
        window.acceptsMouseMovedEvents = true
        mouseBridges[ObjectIdentifier(window)] = mouseBridge
        window.contentView = webView
        window.delegate = self
        window.isReleasedWhenClosed = false
        windows.append(window)
        window.center()
        if windows.count > 1 {
            window.setFrameOrigin(NSPoint(x: window.frame.minX + CGFloat((windows.count - 1) * 26),
                                          y: window.frame.minY - CGFloat((windows.count - 1) * 26)))
        }
        window.makeKeyAndOrderFront(nil)
        webView.load(URLRequest(url: url ?? URL(string: "http://127.0.0.1:\(appPort)/")!))
        NSApp.activate(ignoringOtherApps: true)
        return webView
    }

    func forwardTrackpad(_ payload: String) {
        let script = "window.__rodSpaceNativeTrackpad?.update(\(payload));window.__rodSpaceNativeScale?.update(\(payload));"
        for window in windows {
            guard let view = window.contentView as? WKWebView,
                  let path = view.url?.path,
                  path == "/fingerboard.html" || path == "/trackpad-scale.html" else { continue }
            view.evaluateJavaScript(script, completionHandler: nil)
        }
    }

    private static let macAppBootstrap = """
    window.__rodSpaceMacApp = true;
    (()=>{
      if(window.__rodSpaceMacPointerLockInstalled)return;
      window.__rodSpaceMacPointerLockInstalled=true;
      let lockedElement=null;
      Object.defineProperty(document,'pointerLockElement',{configurable:true,get:()=>lockedElement});
      Element.prototype.requestPointerLock=function(){
        lockedElement=this;
        window.webkit?.messageHandlers?.rodSpaceControls?.postMessage({type:'mouseLock',enabled:true});
        document.dispatchEvent(new Event('pointerlockchange'));
        return Promise.resolve();
      };
      document.exitPointerLock=function(){
        if(!lockedElement)return;
        lockedElement=null;
        window.webkit?.messageHandlers?.rodSpaceControls?.postMessage({type:'mouseLock',enabled:false});
        document.dispatchEvent(new Event('pointerlockchange'));
      };
      window.__rodSpaceNativePointerInput={move(dx,dy){
        const handler=window.__rodSpaceNativeMouse;
        if(handler&&typeof handler.move==='function'){handler.move(dx,dy);return;}
        if(lockedElement)lockedElement.dispatchEvent(new MouseEvent('mousemove',{bubbles:true,movementX:dx,movementY:dy,clientX:innerWidth/2,clientY:innerHeight/2}));
      }};
    })();
    """

    func userContentController(_ userContentController: WKUserContentController,
                               didReceive message: WKScriptMessage) {
        guard message.name == "rodSpaceControls",
              let body = message.body as? [String: Any],
              body["type"] as? String == "mouseLock" else { return }
        guard let url = message.frameInfo.request.url else { return }
        let webView = windows.compactMap { $0.contentView as? WKWebView }
            .first { $0.url?.absoluteString == url.absoluteString }
        setMouseLocked(body["enabled"] as? Bool == true, for: webView)
    }

    private func setMouseLocked(_ locked: Bool, for webView: WKWebView?) {
        if locked {
            guard let webView else { return }
            if mouseLockedWebView === webView { return }
            setMouseLocked(false, for: mouseLockedWebView)
            mouseLockedWebView = webView
            pendingMouseDeltaX = 0
            pendingMouseDeltaY = 0
            CGAssociateMouseAndMouseCursorPosition(0)
            NSCursor.hide()
            mouseMoveMonitor = NSEvent.addLocalMonitorForEvents(matching: .mouseMoved) { [weak self] event in
                guard let self, self.mouseLockedWebView != nil else { return event }
                self.pendingMouseDeltaX += event.deltaX
                self.pendingMouseDeltaY += event.deltaY
                return nil
            }
            let timer = DispatchSource.makeTimerSource(queue: .main)
            timer.schedule(deadline: .now(), repeating: .milliseconds(8), leeway: .milliseconds(1))
            timer.setEventHandler { [weak self] in self?.flushNativeMouseMovement() }
            mouseFlushTimer = timer
            timer.resume()
        } else {
            guard mouseLockedWebView != nil else { return }
            mouseLockedWebView = nil
            if let mouseMoveMonitor { NSEvent.removeMonitor(mouseMoveMonitor) }
            mouseMoveMonitor = nil
            mouseFlushTimer?.cancel()
            mouseFlushTimer = nil
            pendingMouseDeltaX = 0
            pendingMouseDeltaY = 0
            CGAssociateMouseAndMouseCursorPosition(1)
            NSCursor.unhide()
        }
    }

    private func flushNativeMouseMovement() {
        guard let webView = mouseLockedWebView,
              pendingMouseDeltaX != 0 || pendingMouseDeltaY != 0 else { return }
        let dx = pendingMouseDeltaX
        let dy = pendingMouseDeltaY
        pendingMouseDeltaX = 0
        pendingMouseDeltaY = 0
        let script = String(format: "window.__rodSpaceNativePointerInput?.move(%.4f, %.4f);", dx, dy)
        webView.evaluateJavaScript(script, completionHandler: nil)
    }

    func windowDidResignKey(_ notification: Notification) {
        guard let window = notification.object as? NSWindow else { return }
        mouseBridges[ObjectIdentifier(window)]?.deactivate()
        if let view = window.contentView as? WKWebView, mouseLockedWebView === view {
            setMouseLocked(false, for: nil)
        }
    }

    func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) {
        if let window = webView.window {
            mouseBridges[ObjectIdentifier(window)]?.deactivate()
        }
        if mouseLockedWebView === webView { setMouseLocked(false, for: nil) }
    }

    func windowWillClose(_ notification: Notification) {
        guard let closed = notification.object as? NSWindow else { return }
        if let webView = closed.contentView as? WKWebView, mouseLockedWebView === webView {
            setMouseLocked(false, for: nil)
        }
        mouseBridges.removeValue(forKey: ObjectIdentifier(closed))?.stop()
        windows.removeAll { $0 === closed }
    }

    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        if windows.isEmpty { createWindow() }
        else { windows.last?.makeKeyAndOrderFront(nil) }
        return true
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if let url = navigationAction.request.url,
           url.host != "127.0.0.1",
           navigationAction.navigationType == .linkActivated {
            NSWorkspace.shared.open(url)
            decisionHandler(.cancel)
            return
        }
        decisionHandler(.allow)
    }

    func webView(_ webView: WKWebView,
                 requestMediaCapturePermissionFor origin: WKSecurityOrigin,
                 initiatedByFrame frame: WKFrameInfo,
                 type: WKMediaCaptureType,
                 decisionHandler: @escaping (WKPermissionDecision) -> Void) {
        guard origin.protocol == "http",
              origin.host == "127.0.0.1",
              origin.port == Int(appPort),
              frame.isMainFrame,
              ["/tennis/camera.html", "/beat-saber/play.html",
               "/pulse-kit/index.html", "/small-magic/index.html",
               "/pushup/index.html"].contains(frame.request.url?.path ?? ""),
              type == .camera else {
            decisionHandler(.deny)
            return
        }
        decisionHandler(.prompt)
    }

    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        guard let url = navigationAction.request.url else { return nil }
        if url.host == "127.0.0.1" {
            return createWindow(url: url, configuration: configuration)
        }
        NSWorkspace.shared.open(url)
        return nil
    }

    private func showFatal(_ message: String) {
        let alert = NSAlert()
        alert.messageText = "Rod Space couldn’t open"
        alert.informativeText = message
        alert.alertStyle = .critical
        alert.runModal()
        NSApp.terminate(nil)
    }

    func applicationWillTerminate(_ notification: Notification) {
        setMouseLocked(false, for: nil)
        RSStopTrackpad()
        currentRodSpaceApp = nil
        server?.stop()
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
        false
    }
}

let app = NSApplication.shared
private let delegate = AppDelegate()
app.delegate = delegate
app.setActivationPolicy(.regular)
app.run()
