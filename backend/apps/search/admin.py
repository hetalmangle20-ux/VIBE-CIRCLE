from django.contrib import admin

from apps.search.models import RecentSearch


@admin.register(RecentSearch)
class RecentSearchAdmin(admin.ModelAdmin):
    list_display = ('user', 'query', 'updated_at')
    search_fields = ('user__username', 'query')
