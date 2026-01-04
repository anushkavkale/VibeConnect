from django.shortcuts import render, redirect, get_object_or_404
from django.contrib.auth.decorators import login_required
from django.contrib import messages
from django.http import JsonResponse
from django.views.decorators.http import require_POST
from .models import Room, Message

@login_required
def simple_room_view(request, room_name):
    """Simple HTTP-based chat room view"""
    # Get or create room
    room, created = Room.objects.get_or_create(name=room_name)
    
    # Add user to room's online users
    if request.user.is_authenticated:
        room.join(request.user)
    
    # Get recent messages
    messages = Message.objects.filter(room=room).order_by('-timestamp')[:50]
    
    context = {
        'room': room,
        'messages': reversed(messages),  # Show in chronological order
        'online_users': room.online.all(),
    }
    
    return render(request, 'chat/simple_room.html', context)

@login_required
@require_POST
def send_message(request, room_name):
    """Send message via HTTP POST"""
    room = get_object_or_404(Room, name=room_name)
    
    message_content = request.POST.get('message', '').strip()
    if message_content:
        Message.objects.create(
            user=request.user,
            room=room,
            content=message_content
        )
    
    return redirect('simple-room', room_name=room_name)

@login_required
def get_messages(request, room_name):
    """Get recent messages via AJAX"""
    room = get_object_or_404(Room, name=room_name)
    messages = Message.objects.filter(room=room).order_by('-timestamp')[:20]
    
    message_data = []
    for msg in reversed(messages):
        message_data.append({
            'username': msg.user.username,
            'content': msg.content,
            'timestamp': msg.timestamp.strftime('%H:%M:%S'),
        })
    
    return JsonResponse({'messages': message_data})
