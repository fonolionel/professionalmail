from rest_framework import serializers


class DomainSearchRequestSerializer(serializers.Serializer):
    query = serializers.CharField(max_length=253, trim_whitespace=True)
    extensions = serializers.ListField(
        child=serializers.CharField(max_length=64, trim_whitespace=True),
        allow_empty=False,
        max_length=1000,
    )
