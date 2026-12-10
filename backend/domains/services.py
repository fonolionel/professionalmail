import logging
import math
import re

import requests
from django.core.cache import cache


logger = logging.getLogger(__name__)

VERCEL_DOMAIN_SEARCH_URL = "https://api.vercel.com/v1/registrar/domains/search"
VERCEL_SUPPORTED_TLDS_URL = "https://api.vercel.com/v1/registrar/tlds/supported"
REQUEST_TIMEOUT = (3, 12)
PROVIDER_BATCH_SIZE = 200
SUPPORTED_TLDS_CACHE_KEY = "vercel-supported-tlds"
SUPPORTED_TLDS_CACHE_SECONDS = 3600
DOMAIN_LABEL_PATTERN = re.compile(r"^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$")


class DomainSearchInputError(ValueError):
    pass


class DomainSearchProviderError(Exception):
    pass


class DomainSearchProviderTimeout(DomainSearchProviderError):
    pass


class DomainSearchProviderRateLimit(DomainSearchProviderError):
    pass


def _ascii_label(value):
    try:
        label = value.encode("idna").decode("ascii").lower()
    except UnicodeError as error:
        raise DomainSearchInputError("Enter a valid domain name.") from error

    if not DOMAIN_LABEL_PATTERN.fullmatch(label):
        raise DomainSearchInputError("Enter a valid domain name.")
    return label


def _normalize_search_query(query, supported_extensions):
    value = query.strip().lower()
    if not value or len(value) > 253 or any(char in value for char in "/:@?#"):
        raise DomainSearchInputError("Enter a name or a domain such as materio.com.")

    for extension in sorted(supported_extensions, key=len, reverse=True):
        if value.endswith(extension) and len(value) > len(extension):
            base = value[:-len(extension)]
            if "." in base:
                raise DomainSearchInputError("Enter a registered domain name, not a subdomain.")
            return _ascii_label(base)

    if "." in value:
        parts = value.split(".")
        if len(parts) != 2:
            raise DomainSearchInputError("Enter a name or a domain such as materio.com.")
        _ascii_label(parts[1])
        return _ascii_label(parts[0])

    return _ascii_label(value)


def _normalize_extensions(extensions, supported_extensions=None):
    if not isinstance(extensions, list) or not extensions:
        raise DomainSearchInputError("Select at least one domain extension.")
    if len(extensions) > 1000:
        raise DomainSearchInputError("Select no more than 1000 domain extensions.")

    normalized = []
    seen = set()
    for extension in extensions:
        if not isinstance(extension, str):
            raise DomainSearchInputError("A domain extension is invalid.")
        value = extension.strip().lower()
        if not value.startswith("."):
            raise DomainSearchInputError("A domain extension is invalid.")
        labels = value[1:].split(".")
        if not labels or any(not label for label in labels):
            raise DomainSearchInputError("A domain extension is invalid.")
        suffix = ".".join(_ascii_label(label) for label in labels)
        normalized_extension = f".{suffix}"
        if (
            supported_extensions is not None
            and normalized_extension not in supported_extensions
        ):
            raise DomainSearchInputError("A selected domain extension is not supported.")
        if normalized_extension not in seen:
            normalized.append(normalized_extension)
            seen.add(normalized_extension)

    if not normalized:
        raise DomainSearchInputError("Select at least one domain extension.")
    return normalized


def _normalize_provider_tld(value):
    if not isinstance(value, str):
        raise DomainSearchProviderError("The provider returned an invalid TLD.")
    raw_tld = value.strip().lower()
    if raw_tld.startswith("."):
        raw_tld = raw_tld[1:]
    labels = raw_tld.split(".")
    if not labels or any(not label for label in labels):
        raise DomainSearchProviderError("The provider returned an invalid TLD.")
    try:
        return f".{'.'.join(_ascii_label(label) for label in labels)}"
    except DomainSearchInputError as error:
        raise DomainSearchProviderError("The provider returned an invalid TLD.") from error


def get_supported_tlds():
    cached_tlds = cache.get(SUPPORTED_TLDS_CACHE_KEY)
    if cached_tlds is not None:
        return cached_tlds

    try:
        response = requests.get(
            VERCEL_SUPPORTED_TLDS_URL,
            headers={"Accept": "application/json"},
            timeout=REQUEST_TIMEOUT,
        )
    except requests.Timeout as error:
        logger.warning("Vercel supported-TLD request timed out.")
        raise DomainSearchProviderTimeout from error
    except requests.RequestException as error:
        logger.warning("Vercel supported-TLD request failed.")
        raise DomainSearchProviderError from error

    if response.status_code == 429:
        raise DomainSearchProviderRateLimit
    if not response.ok:
        logger.warning("Vercel supported-TLD request returned HTTP %s.", response.status_code)
        raise DomainSearchProviderError

    try:
        payload = response.json()
    except ValueError as error:
        logger.warning("Vercel supported-TLD response was not valid JSON.")
        raise DomainSearchProviderError from error

    if not isinstance(payload, list) or not payload or len(payload) > 1000:
        raise DomainSearchProviderError("The provider returned an invalid supported-TLD list.")

    tlds = []
    seen = set()
    for item in payload:
        tld = _normalize_provider_tld(item)
        if tld not in seen:
            tlds.append(tld)
            seen.add(tld)

    if not tlds:
        raise DomainSearchProviderError("The provider returned an empty supported-TLD list.")

    cache.set(SUPPORTED_TLDS_CACHE_KEY, tlds, SUPPORTED_TLDS_CACHE_SECONDS)
    return tlds


def build_domain_candidates(query, extensions, supported_extensions):
    base = _normalize_search_query(query, supported_extensions)
    suffixes = _normalize_extensions(extensions, set(supported_extensions))
    domains = [f"{base}{suffix}" for suffix in suffixes]
    return domains


def _optional_price(value):
    if value is None:
        return None
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise DomainSearchProviderError("The provider returned an invalid price.")
    if value < 0 or not math.isfinite(value):
        raise DomainSearchProviderError("The provider returned an invalid price.")
    return value


def _normalize_search_results(payload, requested_domains):
    if not isinstance(payload, dict) or not isinstance(payload.get("results"), list):
        raise DomainSearchProviderError("The provider returned an invalid search response.")

    provider_results = payload["results"]
    if len(provider_results) != len(requested_domains):
        raise DomainSearchProviderError("The provider returned an incomplete search response.")

    results = []
    for requested_domain, item in zip(requested_domains, provider_results):
        if not isinstance(item, dict):
            raise DomainSearchProviderError("The provider returned an invalid search result.")

        domain = item.get("domain")
        available = item.get("available")
        if (
            not isinstance(domain, str)
            or domain.lower() != requested_domain
            or not isinstance(available, bool)
        ):
            raise DomainSearchProviderError("The provider returned an invalid search result.")

        years = item.get("years")
        if years is not None and (
            isinstance(years, bool) or not isinstance(years, int) or years < 1
        ):
            raise DomainSearchProviderError("The provider returned an invalid registration term.")

        results.append(
            {
                "domain": requested_domain,
                "available": available,
                "years": years,
                "price": _optional_price(item.get("price")),
                "renewalPrice": _optional_price(item.get("renewalPrice")),
                "currency": "USD",
            }
        )
    return results


def _search_domain_batch(domains):
    try:
        response = requests.post(
            VERCEL_DOMAIN_SEARCH_URL,
            json={"domains": domains},
            headers={"Accept": "application/json"},
            timeout=REQUEST_TIMEOUT,
        )
    except requests.Timeout as error:
        logger.warning("Vercel domain search timed out.")
        raise DomainSearchProviderTimeout from error
    except requests.RequestException as error:
        logger.warning("Vercel domain search request failed.")
        raise DomainSearchProviderError from error

    if response.status_code == 429:
        raise DomainSearchProviderRateLimit
    if not response.ok:
        logger.warning("Vercel domain search returned HTTP %s.", response.status_code)
        raise DomainSearchProviderError

    try:
        payload = response.json()
    except ValueError as error:
        logger.warning("Vercel domain search returned invalid JSON.")
        raise DomainSearchProviderError from error

    return _normalize_search_results(payload, domains)


def search_domains(query, extensions):
    supported_extensions = get_supported_tlds()
    domains = build_domain_candidates(query, extensions, supported_extensions)
    results = []

    for start in range(0, len(domains), PROVIDER_BATCH_SIZE):
        batch = domains[start:start + PROVIDER_BATCH_SIZE]
        results.extend(_search_domain_batch(batch))

    return results
