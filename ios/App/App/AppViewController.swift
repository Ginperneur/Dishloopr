import Capacitor

/// Registers the app's own native plugins (Capacitor only auto-registers npm plugins).
class AppViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(ProStorePlugin())
    }
}
