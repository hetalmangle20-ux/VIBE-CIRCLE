from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path
from drf_spectacular.views import (
    SpectacularAPIView,
    SpectacularRedocView,
    SpectacularSwaggerView,
)

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/v1/', include('apps.core.urls')),
    path('api/v1/auth/', include('apps.accounts.urls')),
    path('api/v1/profiles/', include('apps.profiles.urls')),
    path('api/v1/messaging/', include('apps.messaging.urls')),
    path('api/v1/reels/', include('apps.reels.urls')),
    path('api/v1/posts/', include('apps.posts.urls')),
    path('api/v1/stories/', include('apps.stories.urls')),
    path('api/v1/social/', include('apps.social.urls')),
    path('api/v1/communities/', include('apps.communities.urls')),
    path('api/v1/notifications/', include('apps.notifications.urls')),
    path('api/v1/search/', include('apps.search.urls')),
    path('api/v1/moderation/', include('apps.moderation.urls')),
    # Backward-compatible health endpoint from initial scaffold
    path('api/', include('api.urls')),
    # OpenAPI / Swagger documentation
    path('api/schema/', SpectacularAPIView.as_view(), name='schema'),
    path('api/docs/', SpectacularSwaggerView.as_view(url_name='schema'), name='swagger-ui'),
    path('api/redoc/', SpectacularRedocView.as_view(url_name='schema'), name='redoc'),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
