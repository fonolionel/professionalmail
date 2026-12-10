from django.urls import path

from .views import EmailPlanCheckoutView, HostingVpsPlanCheckoutView, WebsitePlanCheckoutView
from .paypal import PayPalCaptureOrderView, PayPalCreateOrderView


app_name = "billing"

urlpatterns = [
    path("email/checkout/", EmailPlanCheckoutView.as_view(), name="email-plan-checkout"),
    path("hosting/checkout/", HostingVpsPlanCheckoutView.as_view(), name="hosting-vps-plan-checkout"),
    path("website/checkout/", WebsitePlanCheckoutView.as_view(), name="website-plan-checkout"),
    path("paypal/orders/", PayPalCreateOrderView.as_view(), name="paypal-create-order"),
    path("paypal/capture/", PayPalCaptureOrderView.as_view(), name="paypal-capture-order"),
]
