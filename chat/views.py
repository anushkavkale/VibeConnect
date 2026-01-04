from django.shortcuts import render, redirect
from django.contrib.auth.decorators import login_required
from django.contrib import messages
from django.http import JsonResponse
from django.views.decorators.http import require_http_methods
from django.db import connection
from django.core.cache import cache
from channels.layers import get_channel_layer

from chat.models import Room, RoomRecommendation, UserActivity
# from chat.ai_services import ai_service  # Temporarily disabled


@login_required
def index_view(request):
    rooms = Room.objects.all()
    user_rooms = Room.objects.filter(online=request.user)
    
    # AI recommendations temporarily disabled
    # recommendations = ai_service.recommend_rooms(
    #     user_id=request.user.id,
    #     user_rooms=[room.name for room in user_rooms],
    #     all_rooms=[room.name for room in rooms]
    # )
    recommendations = []
    
    # Save recommendations to database
    for rec in recommendations:
        room_obj = Room.objects.get(name=rec['room_name'])
        RoomRecommendation.objects.get_or_create(
            user=request.user,
            room=room_obj,
            defaults={
                'score': rec['score'],
                'reason': rec['reason']
            }
        )
    
    return render(request, 'index.html', {
        'rooms': rooms,
        'user': request.user,
        'recommendations': recommendations[:5]  # Top 5 recommendations
    })


@login_required
def get_recommendations(request):
    """API endpoint to get room recommendations"""
    rooms = Room.objects.all()
    user_rooms = Room.objects.filter(online=request.user)
    
    # AI recommendations temporarily disabled
    # recommendations = ai_service.recommend_rooms(
    #     user_id=request.user.id,
    #     user_rooms=[room.name for room in user_rooms],
    #     all_rooms=[room.name for room in rooms]
    # )
    recommendations = []
    
    return JsonResponse({'recommendations': recommendations})


@login_required
def room_view(request, room_name):
    chat_room, created = Room.objects.get_or_create(name=room_name)
    
    # Add user to room's online users
    if request.user.is_authenticated:
        chat_room.join(request.user)
    
    return render(request, 'chat/room.html', {
        'room': chat_room,
        'user': request.user,
    })


@require_http_methods(["GET"])
def health_check(request):
    """
    Health check endpoint for monitoring and load balancers
    Returns comprehensive health status of all components
    """
    try:
        # Check database connection
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
            db_status = "healthy"
        db_error = None
    except Exception as e:
        db_status = "unhealthy"
        db_error = str(e)
    
    # Check Redis connection
    try:
        channel_layer = get_channel_layer()
        redis_client = channel_layer._redis_connection
        redis_client.ping()
        redis_status = "healthy"
        redis_error = None
    except Exception as e:
        redis_status = "unhealthy"
        redis_error = str(e)
    
    # Check cache
    try:
        cache.set('health_check', 'ok', 10)
        cache_status = "healthy" if cache.get('health_check') == 'ok' else "unhealthy"
        cache_error = None
    except Exception as e:
        cache_status = "unhealthy"
        cache_error = str(e)
    
    # Overall status
    overall_status = "healthy" if all([
        db_status == "healthy",
        redis_status == "healthy",
        cache_status == "healthy"
    ]) else "unhealthy"
    
    response_data = {
        "status": overall_status,
        "timestamp": request.META.get("HTTP_DATE", "unknown"),
        "version": "1.0.0",
        "environment": request.META.get("DJANGO_SETTINGS_MODULE", "unknown"),
        "checks": {
            "database": {
                "status": db_status,
                "error": db_error
            },
            "redis": {
                "status": redis_status,
                "error": redis_error
            },
            "cache": {
                "status": cache_status,
                "error": cache_error
            }
        }
    }
    
    status_code = 200 if overall_status == "healthy" else 503
    return JsonResponse(response_data, status=status_code)
