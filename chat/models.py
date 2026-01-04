from django.contrib.auth.models import User
from django.db import models


class Room(models.Model):
    name = models.CharField(max_length=128)
    online = models.ManyToManyField(to=User, blank=True)

    def get_online_count(self):
        return self.online.count()

    def join(self, user):
        self.online.add(user)
        self.save()

    def leave(self, user):
        self.online.remove(user)
        self.save()

    def __str__(self):
        return f'{self.name} ({self.get_online_count()})'


class Message(models.Model):
    user = models.ForeignKey(to=User, on_delete=models.CASCADE)
    room = models.ForeignKey(to=Room, on_delete=models.CASCADE)
    content = models.CharField(max_length=512)
    timestamp = models.DateTimeField(auto_now_add=True)
    
    # AI-related fields
    sentiment_score = models.FloatField(null=True, blank=True)
    sentiment_label = models.CharField(max_length=20, null=True, blank=True)
    toxicity_score = models.FloatField(null=True, blank=True)
    is_toxic = models.BooleanField(default=False)
    is_flagged = models.BooleanField(default=False)
    ai_processed = models.BooleanField(default=False)

    def __str__(self):
        return f'{self.user.username}: {self.content} [{self.timestamp}]'


class RoomRecommendation(models.Model):
    user = models.ForeignKey(to=User, on_delete=models.CASCADE)
    room = models.ForeignKey(to=Room, on_delete=models.CASCADE)
    score = models.FloatField(default=0.0)
    reason = models.CharField(max_length=200, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    is_dismissed = models.BooleanField(default=False)

    class Meta:
        ordering = ['-score', '-created_at']

    def __str__(self):
        return f'Recommendation: {self.room.name} for {self.user.username}'


class UserActivity(models.Model):
    user = models.ForeignKey(to=User, on_delete=models.CASCADE)
    room = models.ForeignKey(to=Room, on_delete=models.CASCADE)
    message_count = models.IntegerField(default=0)
    last_active = models.DateTimeField(auto_now=True)
    total_time_spent = models.IntegerField(default=0)  # in minutes

    class Meta:
        unique_together = ['user', 'room']

    def __str__(self):
        return f'{self.user.username} in {self.room.name}: {self.message_count} messages'


class PersonalityTest(models.Model):
    name = models.CharField(max_length=100)
    description = models.TextField()
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    
    def __str__(self):
        return self.name


class PersonalityQuestion(models.Model):
    test = models.ForeignKey(PersonalityTest, on_delete=models.CASCADE, related_name='questions')
    question_text = models.TextField()
    question_type = models.CharField(max_length=20, choices=[
        ('single', 'Single Choice'),
        ('multiple', 'Multiple Choice'),
        ('scale', 'Scale 1-5'),
        ('open', 'Open Ended')
    ])
    order = models.IntegerField(default=0)
    
    class Meta:
        ordering = ['order']
    
    def __str__(self):
        return f'{self.test.name} - Q{self.order + 1}'


class PersonalityChoice(models.Model):
    question = models.ForeignKey(PersonalityQuestion, on_delete=models.CASCADE, related_name='choices')
    choice_text = models.CharField(max_length=200)
    personality_traits = models.JSONField(default=dict)  # e.g., {"extraversion": 2, "agreeableness": 1}
    points = models.IntegerField(default=0)
    
    def __str__(self):
        return f'{self.question.question_text[:30]}... - {self.choice_text}'


class UserPersonalityProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE)
    extraversion = models.FloatField(default=0.0)
    agreeableness = models.FloatField(default=0.0)
    conscientiousness = models.FloatField(default=0.0)
    neuroticism = models.FloatField(default=0.0)
    openness = models.FloatField(default=0.0)
    personality_type = models.CharField(max_length=50, blank=True)
    test_completed_at = models.DateTimeField(auto_now_add=True)
    
    def get_dominant_trait(self):
        traits = {
            'Extraversion': self.extraversion,
            'Agreeableness': self.agreeableness,
            'Conscientiousness': self.conscientiousness,
            'Neuroticism': self.neuroticism,
            'Openness': self.openness
        }
        return max(traits, key=traits.get)
    
    def __str__(self):
        return f'{self.user.username} - {self.personality_type or "Unknown"}'


class PersonalityRoomMapping(models.Model):
    personality_type = models.CharField(max_length=50)
    room_type = models.CharField(max_length=50, choices=[
        ('social', 'Social & Casual'),
        ('professional', 'Professional & Networking'),
        ('creative', 'Creative & Arts'),
        ('support', 'Support & Wellness'),
        ('learning', 'Learning & Development'),
        ('gaming', 'Gaming & Entertainment')
    ])
    description = models.TextField()
    min_trait_score = models.FloatField(default=0.0)
    
    def __str__(self):
        return f'{self.personality_type} -> {self.room_type}'


class UserTestResponse(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    test = models.ForeignKey(PersonalityTest, on_delete=models.CASCADE)
    question = models.ForeignKey(PersonalityQuestion, on_delete=models.CASCADE)
    choice = models.ForeignKey(PersonalityChoice, on_delete=models.CASCADE, null=True, blank=True)
    open_answer = models.TextField(blank=True)
    scale_answer = models.IntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        unique_together = ['user', 'test', 'question']
    
    def __str__(self):
        return f'{self.user.username} - {self.test.name} - Q{self.question.order + 1}'
