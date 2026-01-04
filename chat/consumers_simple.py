import json
from channels.generic.websocket import WebsocketConsumer
from asgiref.sync import async_to_sync

# Store online users in memory (for development)
online_users = {}

class ChatConsumer(WebsocketConsumer):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.room_name = None
        self.room_group_name = None
        self.username = None

    def connect(self):
        self.room_name = self.scope['url_route']['kwargs']['room_name']
        self.room_group_name = f'chat_{self.room_name}'
        
        # Get username from authenticated user or create a guest name
        if self.scope["user"].is_authenticated:
            self.username = self.scope["user"].username
        else:
            # For testing purposes, use a consistent guest name
            # This allows multiple browser sessions to use the same username
            # In production, you might want to use a proper user authentication system
            self.username = "TestUser"

        # Accept the connection
        self.accept()
        print(f"WebSocket connection accepted for room: {self.room_name}, user: {self.username}")

        # Add user to online users list
        if self.room_name not in online_users:
            online_users[self.room_name] = set()
        online_users[self.room_name].add(self.username)

        # Join the room group
        self.channel_layer.group_add(
            self.room_group_name,
            self.channel_name,
        )

        # Send current user list to the new user
        self.send_user_list()
        
        # Send updated user list to all users
        self.channel_layer.group_send(
            self.room_group_name,
            {
                'type': 'user_list_update',
                'users': list(online_users[self.room_name]),
                'count': len(online_users[self.room_name])
            }
        )

        # Send join message
        self.channel_layer.group_send(
            self.room_group_name,
            {
                'type': 'chat_message',
                'user': 'System',
                'message': f'{self.username} joined the room'
            }
        )

    def disconnect(self, close_code):
        # Remove user from online users list
        if self.room_name in online_users and self.username in online_users[self.room_name]:
            online_users[self.room_name].remove(self.username)
            if not online_users[self.room_name]:
                del online_users[self.room_name]

        # Leave the room group
        self.channel_layer.group_discard(
            self.room_group_name,
            self.channel_name,
        )

        # Send updated user list to all users
        self.send_user_list()

        # Send leave message
        self.channel_layer.group_send(
            self.room_group_name,
            {
                'type': 'chat_message',
                'user': 'System',
                'message': f'{self.username} left the room'
            }
        )

    def receive(self, text_data):
        print(f"Received message: {text_data}")
        text_data_json = json.loads(text_data)
        message = text_data_json.get('message', '')
        target_user = text_data_json.get('target_user', None)
        message_type = text_data_json.get('type', 'public')
        file_data = text_data_json.get('file', None)
        emoji = text_data_json.get('emoji', None)
        username = text_data_json.get('username', None)
        
        # Handle screen sharing events
        screen_share_type = text_data_json.get('type')
        if screen_share_type == 'screen_share_started':
            user = text_data_json.get('user', self.username)
            self.channel_layer.group_send(
                self.room_group_name,
                {
                    'type': 'screen_share_started',
                    'user': user,
                    'message': f'🖥️ {user} started sharing their screen'
                }
            )
            return
        elif screen_share_type == 'screen_share_stopped':
            user = text_data_json.get('user', self.username)
            self.channel_layer.group_send(
                self.room_group_name,
                {
                    'type': 'screen_share_stopped',
                    'user': user,
                    'message': f'🖥️ {user} stopped sharing their screen'
                }
            )
            return
        
        # Handle voice message events
        voice_type = text_data_json.get('type')
        if voice_type == 'voice_message':
            user = text_data_json.get('user', self.username)
            audio_data = text_data_json.get('audio', '')
            duration = text_data_json.get('duration', 0)
            
            self.channel_layer.group_send(
                self.room_group_name,
                {
                    'type': 'voice_message',
                    'user': user,
                    'audio': audio_data,
                    'duration': duration,
                    'message': f'🎤 {user} sent a voice message ({duration}s)'
                }
            )
            return

        if message:
            print(f"Processing {message_type} message from {self.username}: {message}")
            
            if message_type == 'private' and target_user:
                if file_data:
                    # Send private file
                    self.send_private_file(target_user, file_data, message)
                else:
                    # Send private message
                    self.send_private_message(target_user, message)
            elif message_type == 'private_file' and target_user:
                # Send private file
                self.send_private_file(target_user, file_data, message)
            elif message_type == 'public_file':
                # Send public file
                self.send_public_file(file_data, message)
            elif message_type == 'reaction':
                # Handle reaction
                self.send_reaction(emoji, username)
            elif message_type in ['call_request', 'call_accept', 'call_reject', 'call_offer', 'call_answer', 'ice_candidate', 'call_end']:
                # Handle WebRTC signaling
                target_user = text_data_json.get('target_user')
                if target_user:
                    self.send_call_signaling(message_type, target_user, text_data_json)
            else:
                # Send public message to room group
                self.channel_layer.group_send(
                    self.room_group_name,
                    {
                        'type': 'chat_message',
                        'user': self.username,
                        'message': message,
                        'message_type': 'public'
                    }
                )
                print(f"Public message sent to group {self.room_group_name}")
        else:
            print("Empty message received")

    def send_private_message(self, target_user, message):
        """Send a private message to a specific user"""
        # Find the target user's channel in this room
        if self.room_name in online_users:
            # Create a unique private message group for these two users
            private_group_name = f"private_{self.room_name}_{sorted([self.username, target_user])[0]}_{sorted([self.username, target_user])[1]}"
            
            # Send to both users in the private conversation
            self.channel_layer.group_send(
                self.room_group_name,
                {
                    'type': 'private_message',
                    'from_user': self.username,
                    'to_user': target_user,
                    'message': message,
                    'message_type': 'private'
                }
            )
            print(f"Private message sent from {self.username} to {target_user}")

    def send_private_file(self, target_user, file_data, message):
        """Send a private file to a specific user"""
        if self.room_name in online_users:
            self.channel_layer.group_send(
                self.room_group_name,
                {
                    'type': 'private_file',
                    'from_user': self.username,
                    'to_user': target_user,
                    'file': file_data,
                    'message': message,
                    'message_type': 'private'
                }
            )
            print(f"Private file sent from {self.username} to {target_user}: {file_data.get('name', 'Unknown file')}")

    def send_public_file(self, file_data, message):
        """Send a file to all users in the room"""
        self.channel_layer.group_send(
            self.room_group_name,
            {
                'type': 'public_file',
                'user': self.username,
                'file': file_data,
                'message': message,
                'message_type': 'public'
            }
        )
        print(f"Public file sent from {self.username}: {file_data.get('name', 'Unknown file')}")

    def public_file(self, event):
        """Handle public file messages"""
        print(f"Sending public file to client: {event.get('file', {}).get('name', 'Unknown')}")
        self.send(text_data=json.dumps(event))

    def private_file(self, event):
        """Handle private file messages"""
        print(f"Sending private file to client: {event.get('file', {}).get('name', 'Unknown')}")
        # Only send to the intended recipient or sender
        if event['to_user'] == self.username or event['from_user'] == self.username:
            self.send(text_data=json.dumps(event))
            print(f"Private file delivered to {self.username}")

    def chat_message(self, event):
        print(f"Sending chat message to client: {event}")
        # Send message to WebSocket
        self.send(text_data=json.dumps(event))
        print("Message sent to WebSocket")

    def private_message(self, event):
        """Handle private messages"""
        print(f"Sending private message to client: {event}")
        # Only send to the intended recipient or sender
        if event['to_user'] == self.username or event['from_user'] == self.username:
            self.send(text_data=json.dumps(event))
            print(f"Private message delivered to {self.username}")

    def reaction(self, event):
        """Handle reaction messages"""
        print(f"Sending reaction to client: {event}")
        self.send(text_data=json.dumps(event))

    def send_call_signaling(self, signal_type, target_user, data):
        """Send WebRTC signaling messages"""
        signaling_data = {
            'type': signal_type,
            'from_user': self.username,
            'to_user': target_user
        }
        
        # Add specific data based on signal type
        if signal_type == 'call_request':
            signaling_data['caller'] = data.get('caller')
            signaling_data['is_video'] = data.get('is_video')
        elif signal_type in ['call_offer', 'call_answer']:
            signaling_data['offer'] = data.get('offer')
            signaling_data['answer'] = data.get('answer')
        elif signal_type == 'ice_candidate':
            signaling_data['candidate'] = data.get('candidate')
        
        # Send to room group (will be filtered by recipient)
        self.channel_layer.group_send(
            self.room_group_name,
            signaling_data
        )
        print(f"Call signaling sent: {signal_type} from {self.username} to {target_user}")

    def call_request(self, event):
        """Handle call request"""
        if event['to_user'] == self.username:
            self.send(text_data=json.dumps(event))

    def call_accept(self, event):
        """Handle call acceptance"""
        if event['to_user'] == self.username or event['from_user'] == self.username:
            self.send(text_data=json.dumps(event))

    def call_reject(self, event):
        """Handle call rejection"""
        if event['to_user'] == self.username or event['from_user'] == self.username:
            self.send(text_data=json.dumps(event))

    def call_offer(self, event):
        """Handle call offer"""
        if event['to_user'] == self.username:
            self.send(text_data=json.dumps(event))

    def call_answer(self, event):
        """Handle call answer"""
        if event['to_user'] == self.username:
            self.send(text_data=json.dumps(event))

    def ice_candidate(self, event):
        """Handle ICE candidate"""
        if event['to_user'] == self.username:
            self.send(text_data=json.dumps(event))

    def call_end(self, event):
        """Handle call end"""
        if event['to_user'] == self.username or event['from_user'] == self.username:
            self.send(text_data=json.dumps(event))

    def screen_share_started(self, event):
        """Handle screen share started event"""
        self.send(text_data=json.dumps({
            'type': 'screen_share_started',
            'user': event['user'],
            'message': event['message']
        }))

    def screen_share_stopped(self, event):
        """Handle screen share stopped event"""
        self.send(text_data=json.dumps({
            'type': 'screen_share_stopped',
            'user': event['user'],
            'message': event['message']
        }))

    def voice_message(self, event):
        """Handle voice message event"""
        self.send(text_data=json.dumps({
            'type': 'voice_message',
            'user': event['user'],
            'audio': event['audio'],
            'duration': event['duration'],
            'message': event['message']
        }))

    def message_edit(self, event):
        """Handle message edit event"""
        self.send(text_data=json.dumps({
            'type': 'message_edit',
            'user': event['user'],
            'message': event['message'],
            'original_message': event['original_message'],
            'message_id': event['message_id']
        }))

    def message_delete(self, event):
        """Handle message delete event"""
        self.send(text_data=json.dumps({
            'type': 'message_delete',
            'user': event['user'],
            'message_id': event['message_id']
        }))

    def user_join(self, event):
        # Handle user join event
        self.send_user_list()

    def user_leave(self, event):
        # Handle user leave event
        self.send_user_list()

    def send_user_list(self):
        """Send updated user list to all users in the room"""
        if self.room_name in online_users:
            users_list = list(online_users[self.room_name])
            self.channel_layer.group_send(
                self.room_group_name,
                {
                    'type': 'user_list_update',
                    'users': users_list,
                    'count': len(users_list)
                }
            )

    def user_list_update(self, event):
        """Handle user list update"""
        self.send(text_data=json.dumps(event))
