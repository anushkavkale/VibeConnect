from django.urls import re_path

from . import consumers_simple

websocket_urlpatterns = [
    re_path(r'ws/chat/(?P<room_name>[\w-]+)/$', consumers_simple.ChatConsumer.as_asgi()),
]
