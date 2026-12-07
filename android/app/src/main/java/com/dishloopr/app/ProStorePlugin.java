package com.dishloopr.app;

import android.content.Intent;
import android.net.Uri;
import androidx.annotation.NonNull;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.PurchasesUpdatedListener;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryPurchasesParams;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Consumer;

/**
 * Owner Pro through Google Play Billing: the Android twin of ios/App/App/ProStorePlugin.swift,
 * with the same JS name and methods (see src/lib/storePro.ts). The web layer gets each purchase
 * token and hands it to the google-pro-verify edge function, which reads the purchase at Google
 * and acknowledges it before granting Pro. Nothing is acknowledged or trusted on the device.
 */
@CapacitorPlugin(name = "ProStore")
public class ProStorePlugin extends Plugin implements PurchasesUpdatedListener {

    private BillingClient billing;
    private final Map<String, ProductDetails> details = new HashMap<>();
    private final List<Runnable> waiting = new ArrayList<>();
    private boolean connecting;
    private PluginCall purchaseCall;
    private String purchaseProductId;

    @Override
    public void load() {
        billing = BillingClient.newBuilder(getContext())
            .setListener(this)
            .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
            .build();
    }

    @Override
    protected void handleOnDestroy() {
        if (billing != null) billing.endConnection();
    }

    /** Runs action once Play is connected; (re)connects when needed. */
    private void whenReady(PluginCall call, Runnable action) {
        if (billing.isReady()) {
            action.run();
            return;
        }
        synchronized (waiting) {
            waiting.add(() -> {
                if (billing.isReady()) action.run();
                else call.reject("Google Play is nu niet bereikbaar. Probeer het later opnieuw.");
            });
            if (connecting) return;
            connecting = true;
        }
        billing.startConnection(new BillingClientStateListener() {
            @Override
            public void onBillingSetupFinished(@NonNull BillingResult result) {
                List<Runnable> run;
                synchronized (waiting) {
                    run = new ArrayList<>(waiting);
                    waiting.clear();
                    connecting = false;
                }
                for (Runnable r : run) r.run();
            }

            @Override
            public void onBillingServiceDisconnected() {}
        });
    }

    private void loadDetails(PluginCall call, List<String> ids, Consumer<List<ProductDetails>> done) {
        List<QueryProductDetailsParams.Product> products = new ArrayList<>();
        for (String id : ids) {
            products.add(QueryProductDetailsParams.Product.newBuilder().setProductId(id).setProductType(BillingClient.ProductType.SUBS).build());
        }
        whenReady(call, () -> billing.queryProductDetailsAsync(
            QueryProductDetailsParams.newBuilder().setProductList(products).build(),
            (result, list) -> {
                if (result.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                    call.reject("Producten laden lukte niet: " + result.getDebugMessage());
                    return;
                }
                for (ProductDetails d : list.getProductDetailsList()) details.put(d.getProductId(), d);
                done.accept(list.getProductDetailsList());
            }
        ));
    }

    /** The base plan (no promotional offer), else the first offer. */
    private static ProductDetails.SubscriptionOfferDetails baseOffer(ProductDetails d) {
        List<ProductDetails.SubscriptionOfferDetails> offers = d.getSubscriptionOfferDetails();
        if (offers == null || offers.isEmpty()) return null;
        for (ProductDetails.SubscriptionOfferDetails o : offers) if (o.getOfferId() == null) return o;
        return offers.get(0);
    }

    @PluginMethod
    public void products(PluginCall call) {
        List<String> ids;
        try {
            ids = call.getArray("ids", new JSArray()).toList();
        } catch (Exception e) {
            call.reject("Ongeldige product-ids");
            return;
        }
        loadDetails(call, ids, (list) -> {
            JSArray out = new JSArray();
            for (ProductDetails d : list) {
                ProductDetails.SubscriptionOfferDetails offer = baseOffer(d);
                if (offer == null) continue;
                List<ProductDetails.PricingPhase> phases = offer.getPricingPhases().getPricingPhaseList();
                JSObject p = new JSObject();
                p.put("id", d.getProductId());
                // The last phase is the recurring price (earlier phases are trials or intro prices).
                p.put("displayPrice", phases.get(phases.size() - 1).getFormattedPrice());
                out.put(p);
            }
            JSObject res = new JSObject();
            res.put("products", out);
            call.resolve(res);
        });
    }

    @PluginMethod
    public void purchase(PluginCall call) {
        String productId = call.getString("productId");
        String account = call.getString("appAccountToken");
        if (productId == null || account == null) {
            call.reject("productId en appAccountToken zijn verplicht");
            return;
        }
        if (purchaseCall != null) {
            call.reject("Er loopt al een aankoop");
            return;
        }
        loadDetails(call, Collections.singletonList(productId), (list) -> {
            ProductDetails d = details.get(productId);
            ProductDetails.SubscriptionOfferDetails offer = d == null ? null : baseOffer(d);
            if (offer == null) {
                call.reject("Product niet gevonden in Google Play");
                return;
            }
            BillingFlowParams params = BillingFlowParams.newBuilder()
                .setProductDetailsParamsList(Collections.singletonList(
                    BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(d).setOfferToken(offer.getOfferToken()).build()))
                // Ties the purchase to the signed-in Dishloopr user; the server checks it.
                .setObfuscatedAccountId(account)
                .build();
            purchaseCall = call;
            purchaseProductId = productId;
            getActivity().runOnUiThread(() -> {
                BillingResult result = billing.launchBillingFlow(getActivity(), params);
                if (result.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                    onPurchasesUpdated(result, null);
                }
            });
        });
    }

    @Override
    public void onPurchasesUpdated(@NonNull BillingResult result, List<Purchase> purchases) {
        PluginCall call = purchaseCall;
        String productId = purchaseProductId;
        purchaseCall = null;
        purchaseProductId = null;
        int code = result.getResponseCode();

        if (call == null) {
            // Purchases finished outside a purchase() call (e.g. a pending payment that cleared).
            if (code == BillingClient.BillingResponseCode.OK && purchases != null) {
                for (Purchase p : purchases) {
                    if (p.getPurchaseState() == Purchase.PurchaseState.PURCHASED) {
                        JSObject data = new JSObject();
                        data.put("token", p.getPurchaseToken());
                        notifyListeners("transaction", data);
                    }
                }
            }
            return;
        }

        JSObject res = new JSObject();
        if (code == BillingClient.BillingResponseCode.USER_CANCELED) {
            res.put("status", "cancelled");
            call.resolve(res);
        } else if (code == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) {
            // Already subscribed on this Google account: hand back the existing token.
            owned(call, (tokens) -> {
                res.put("status", tokens.length() > 0 ? "purchased" : "pending");
                if (tokens.length() > 0) res.put("token", tokens.opt(0));
                call.resolve(res);
            });
        } else if (code != BillingClient.BillingResponseCode.OK || purchases == null) {
            call.reject("Kopen via Google Play lukte niet: " + result.getDebugMessage());
        } else {
            for (Purchase p : purchases) {
                if (!p.getProducts().contains(productId)) continue;
                boolean done = p.getPurchaseState() == Purchase.PurchaseState.PURCHASED;
                res.put("status", done ? "purchased" : "pending");
                if (done) res.put("token", p.getPurchaseToken());
                call.resolve(res);
                return;
            }
            call.reject("Google Play gaf geen aankoop terug");
        }
    }

    /** Purchase tokens of the subscriptions this Google account currently has. */
    private void owned(PluginCall call, Consumer<JSArray> done) {
        whenReady(call, () -> billing.queryPurchasesAsync(
            QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.SUBS).build(),
            (result, purchases) -> {
                if (result.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                    call.reject("Aankopen ophalen lukte niet: " + result.getDebugMessage());
                    return;
                }
                JSArray tokens = new JSArray();
                for (Purchase p : purchases) {
                    if (p.getPurchaseState() == Purchase.PurchaseState.PURCHASED) tokens.put(p.getPurchaseToken());
                }
                done.accept(tokens);
            }
        ));
    }

    @PluginMethod
    public void currentEntitlements(PluginCall call) {
        owned(call, (tokens) -> {
            JSObject res = new JSObject();
            res.put("tokens", tokens);
            call.resolve(res);
        });
    }

    /** Google keeps purchases in sync per account, so restoring is the same lookup. */
    @PluginMethod
    public void restore(PluginCall call) {
        currentEntitlements(call);
    }

    @PluginMethod
    public void manageSubscriptions(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_VIEW,
            Uri.parse("https://play.google.com/store/account/subscriptions?package=" + getContext().getPackageName()));
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(intent);
        call.resolve();
    }
}
