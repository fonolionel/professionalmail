from django.urls import path

from .views import DomainCheckoutView, DomainSearchView, SupportedTldsView


app_name = "domains"

urlpatterns = [
    path("search/", DomainSearchView.as_view(), name="search"),
    path("tlds/", SupportedTldsView.as_view(), name="supported-tlds"),
    path("checkout/", DomainCheckoutView.as_view(), name="checkout"),
]
