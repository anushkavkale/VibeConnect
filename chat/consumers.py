import json
from channels.generic.websocket import AsyncWebsocketConsumer
from django.contrib.auth.models import User
from .models import Message, Room

class ChatConsumer(AsyncWebsocketConsumer):
    def __init__(self, *args, **kwargs):
        super().__init__(args, **kwargs)
        self.room_name = None
        self.room_group_name = None
        self.username = None

    async def connect(self):
        print(f"WebSocket connection attempt for room: {self.scope['url_route']['kwargs']}")
        self.room_name = self.scope['url_route']['kwargs']['room_name']
        # Convert hyphens back to spaces for display
        self.display_name = self.room_name.replace('-', ' ')
        self.room_group_name = f'chat_{self.room_name}'
        self.username = f"User_{id(self)}"  # Simple unique username

        print(f"Accepting WebSocket connection for room: {self.room_name}")
        # Accept the connection
        await self.accept()
        print("WebSocket connection accepted")

        # Join the room group
        await self.channel_layer.group_add(
            self.room_group_name,
            self.channel_name,
        )

        # Send join event to the room and update user list
        await self.channel_layer.group_send(
            self.room_group_name,
            {
                'type': 'user_join',
                'user': self.username,
            }
        )

    def disconnect(self, close_code):
        # Leave the room group
        async_to_sync(self.channel_layer.group_discard)(
            self.room_group_name,
            self.channel_name,
        )

        # Send leave event to the room
        async_to_sync(self.channel_layer.group_send)(
            self.room_group_name,
            {
                'type': 'user_leave',
                'user': self.username,
            }
        )
        
        # Send updated user list to all users
        self.send_user_list()

    def receive(self, text_data):
        text_data_json = json.loads(text_data)
        
        # Handle different message types
        if 'type' in text_data_json:
            if text_data_json['type'] == 'typing':
                # Broadcast typing indicator
                async_to_sync(self.channel_layer.group_send)(
                    self.room_group_name,
                    {
                        'type': 'typing',
                        'user': self.username,
                        'is_typing': text_data_json['is_typing']
                    }
                )
                return
        
        message = text_data_json['message']
        
        # Initialize AI results with default values
        ai_results = {
            'sentiment': {'vader_compound': 0.0, 'overall_sentiment': 'neutral'},
            'toxicity': {'toxicity_score': 0.0, 'is_toxic': False},
            'should_flag': False,
            'ai_response': None
        }
        
        # AI processing temporarily disabled
        # try:
        #     ai_results = ai_service.process_message_with_ai(message, 1, self.room_name)
        # except Exception as e:
        #     print(f"AI processing error: {e}")
        #     # Continue with default AI results if AI fails
        
        # Check if message should be filtered
        if ai_results['should_flag']:
            # Send warning to user
            async_to_sync(self.channel_layer.group_send)(
                self.room_group_name,
                {
                    'type': 'system_message',
                    'message': 'Message flagged for inappropriate content',
                    'user': self.username,
                    'message_type': 'warning'
                }
            )
            return
        
        # Create message (simplified)
        try:
            room_obj = Room.objects.get(name=self.room_name)
            user_obj = User.objects.first()  # Simplified - in production, get actual user
            
            message_obj = Message.objects.create(
                user=user_obj,
                room=room_obj,
                content=message
            )
            
        except Exception as e:
            print(f"Error saving message: {e}")
        
        # Send chat message event to the room
        async_to_sync(self.channel_layer.group_send)(
            self.room_group_name,
            {
                'type': 'chat_message',
                'user': self.username,
                'message': message
            }
        )

    def chat_message(self, event):
        self.send(text_data=json.dumps(event))

    def ai_message(self, event):
        self.send(text_data=json.dumps(event))
    
    def system_message(self, event):
        self.send(text_data=json.dumps(event))

    def user_join(self, event):
        self.send(text_data=json.dumps(event))

    def user_leave(self, event):
        self.send(text_data=json.dumps(event))
    
    def user_list(self, event):
        self.send(text_data=json.dumps(event))
    
    def typing(self, event):
        self.send(text_data=json.dumps(event))
    
    def send_user_list(self):
        """Send updated user list to all connected users in the room"""
        # This is a simplified version - in production you'd track actual users
        # For demo purposes, we'll create some sample users
        sample_users = [
            "Alice", "Bob", "Charlie", "Diana", "Eve", "Frank", "Grace", "Henry"
        ]
        
        # Get a random subset of users to simulate online users
        import random
        num_online = random.randint(2, 6)
        online_users = random.sample(sample_users, num_online)
        
        # Add current user if not already in list
        if hasattr(self, 'username') and self.username not in online_users:
            online_users.append(self.username)
        
        async_to_sync(self.channel_layer.group_send)(
            self.room_group_name,
            {
                'type': 'user_list',
                'users': online_users
            }
        )
