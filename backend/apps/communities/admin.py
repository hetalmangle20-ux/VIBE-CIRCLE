from django.contrib import admin

from apps.communities.models import Community, CommunityJoinRequest, CommunityMember


@admin.register(Community)
class CommunityAdmin(admin.ModelAdmin):
    list_display = ('name', 'slug', 'owner', 'privacy', 'category', 'member_count', 'posts_count', 'is_active')
    list_filter = ('privacy', 'is_active', 'category')
    search_fields = ('name', 'slug', 'description', 'owner__username')


admin.site.register(CommunityMember)
admin.site.register(CommunityJoinRequest)
