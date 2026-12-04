import Foundation
import Capacitor
import StoreKit

/// Owner Pro through Apple In-App Purchase (StoreKit 2).
/// The web layer gets each transaction as Apple's signed JWS and hands it to the
/// apple-pro-verify edge function, which checks the signature before granting Pro.
@objc(ProStorePlugin)
public class ProStorePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "ProStorePlugin"
    public let jsName = "ProStore"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "products", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "purchase", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "currentEntitlements", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "restore", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "manageSubscriptions", returnType: CAPPluginReturnPromise),
    ]

    private var updatesTask: Task<Void, Never>?

    override public func load() {
        // Renewals, refunds and purchases approved later (Ask to Buy) arrive here.
        updatesTask = Task.detached { [weak self] in
            for await result in Transaction.updates {
                if case .verified(let transaction) = result { await transaction.finish() }
                self?.notifyListeners("transaction", data: ["jws": result.jwsRepresentation])
            }
        }
    }

    deinit { updatesTask?.cancel() }

    @objc func products(_ call: CAPPluginCall) {
        let ids = call.getArray("ids", String.self) ?? []
        Task {
            do {
                let products = try await Product.products(for: ids)
                call.resolve(["products": products.map { p in
                    [
                        "id": p.id,
                        "displayName": p.displayName,
                        "displayPrice": p.displayPrice,
                        "period": p.subscription.map { "\($0.subscriptionPeriod.value) \($0.subscriptionPeriod.unit)" } ?? "",
                    ]
                }])
            } catch {
                call.reject(error.localizedDescription)
            }
        }
    }

    @objc func purchase(_ call: CAPPluginCall) {
        guard let productId = call.getString("productId"),
              let token = call.getString("appAccountToken").flatMap(UUID.init(uuidString:)) else {
            call.reject("productId en appAccountToken (UUID) zijn verplicht")
            return
        }
        Task {
            do {
                guard let product = try await Product.products(for: [productId]).first else {
                    call.reject("Product niet gevonden in de App Store")
                    return
                }
                let result = try await product.purchase(options: [.appAccountToken(token)])
                switch result {
                case .success(let verification):
                    if case .verified(let transaction) = verification { await transaction.finish() }
                    call.resolve(["status": "purchased", "jws": verification.jwsRepresentation])
                case .pending:
                    call.resolve(["status": "pending"])
                case .userCancelled:
                    call.resolve(["status": "cancelled"])
                @unknown default:
                    call.resolve(["status": "cancelled"])
                }
            } catch {
                call.reject(error.localizedDescription)
            }
        }
    }

    @objc func currentEntitlements(_ call: CAPPluginCall) {
        Task { call.resolve(["jws": await Self.entitlementJws()]) }
    }

    /// "Aankopen herstellen": sync with the App Store, then return what is active.
    @objc func restore(_ call: CAPPluginCall) {
        Task {
            do {
                try await AppStore.sync()
                call.resolve(["jws": await Self.entitlementJws()])
            } catch {
                call.reject(error.localizedDescription)
            }
        }
    }

    @objc func manageSubscriptions(_ call: CAPPluginCall) {
        Task { @MainActor in
            guard let scene = self.bridge?.viewController?.view.window?.windowScene else {
                call.reject("Geen scherm beschikbaar")
                return
            }
            do {
                try await AppStore.showManageSubscriptions(in: scene)
                call.resolve()
            } catch {
                call.reject(error.localizedDescription)
            }
        }
    }

    private static func entitlementJws() async -> [String] {
        var out: [String] = []
        for await result in Transaction.currentEntitlements { out.append(result.jwsRepresentation) }
        return out
    }
}
