from django.urls import path
from . import views, auth_views, views_simple, views_personality

urlpatterns = [
    # Authentication
    path('login/', auth_views.login_view, name='login'),
    path('signup/', auth_views.signup_view, name='signup'),
    path('logout/', auth_views.logout_view, name='logout'),
    path('profile/', auth_views.profile_view, name='profile'),
    
    # Personality Tests (must come before the catch-all room pattern)
    path('personality/', views_personality.personality_test_home, name='personality_home'),
    path('personality/quick/', views_personality.quick_personality_test, name='quick_personality_test'),
    path('personality/test/<int:test_id>/', views_personality.detailed_personality_test, name='detailed_personality_test'),
    path('personality/profile/', views_personality.my_personality_profile, name='my_personality_profile'),
    path('personality/join/<int:room_id>/', views_personality.join_recommended_room, name='join_recommended_room'),
    
    # Chat
    path('', views.index_view, name='chat-index'),
    path('recommendations/', views.get_recommendations, name='recommendations'),
    path('simple/<str:room_name>/', views_simple.simple_room_view, name='simple-room'),
    path('send/<str:room_name>/', views_simple.send_message, name='send-message'),
    path('api/messages/<str:room_name>/', views_simple.get_messages, name='get-messages'),
    path('health/', views.health_check, name='health-check'),
    path('<str:room_name>/', views.room_view, name='chat-room'),
]
