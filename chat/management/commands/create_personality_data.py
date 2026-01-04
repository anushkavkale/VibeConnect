from django.core.management.base import BaseCommand
from chat.models import PersonalityTest, PersonalityQuestion, PersonalityChoice, PersonalityRoomMapping, Room
from django.contrib.auth.models import User


class Command(BaseCommand):
    help = 'Create sample personality test data'

    def handle(self, *args, **options):
        # Create sample personality test
        test, created = PersonalityTest.objects.get_or_create(
            name="Comprehensive Personality Assessment",
            defaults={
                'description': 'A detailed assessment based on the Big Five personality traits to help you find your perfect chat room match.',
                'is_active': True
            }
        )
        
        if created:
            self.stdout.write(self.style.SUCCESS('Created personality test'))
            
            # Create questions
            questions_data = [
                {
                    'text': 'In social situations, you usually:',
                    'type': 'single',
                    'choices': [
                        ('Initiate conversations with strangers', {'extraversion': 3, 'openness': 1}),
                        ('Wait for others to approach you', {'extraversion': -1, 'agreeableness': 1}),
                        ('Observe before participating', {'openness': 1, 'neuroticism': -1}),
                        ('Feel uncomfortable and leave early', {'neuroticism': 2, 'extraversion': -2}),
                    ]
                },
                {
                    'text': 'When making decisions, you rely more on:',
                    'type': 'single',
                    'choices': [
                        ('Logic and objective analysis', {'conscientiousness': 2, 'agreeableness': -1}),
                        ('Feelings and personal values', {'agreeableness': 2, 'extraversion': 1}),
                        ('Intuition and gut feelings', {'openness': 2, 'neuroticism': 1}),
                        ('Advice from others', {'agreeableness': 3, 'extraversion': 1}),
                    ]
                },
                {
                    'text': 'How do you approach new challenges?',
                    'type': 'single',
                    'choices': [
                        ('Excited to learn something new', {'openness': 3, 'extraversion': 1}),
                        ('Cautiously but willing to try', {'conscientiousness': 2, 'openness': 1}),
                        ('Prefer familiar routines', {'conscientiousness': 1, 'openness': -2}),
                        ('Feel anxious about the unknown', {'neuroticism': 2, 'openness': -1}),
                    ]
                },
                {
                    'text': 'Your ideal weekend involves:',
                    'type': 'single',
                    'choices': [
                        ('Social events and meeting new people', {'extraversion': 3, 'openness': 1}),
                        ('Quiet time with close friends', {'agreeableness': 2, 'extraversion': -1}),
                        ('Creative projects or learning', {'openness': 3, 'conscientiousness': 1}),
                        ('Relaxing at home alone', {'extraversion': -2, 'neuroticism': -1}),
                    ]
                },
                {
                    'text': 'When someone disagrees with you, you:',
                    'type': 'single',
                    'choices': [
                        ('Listen carefully to their perspective', {'agreeableness': 3, 'openness': 1}),
                        ('Defend your position firmly', {'extraversion': 1, 'agreeableness': -1}),
                        ('Look for common ground', {'agreeableness': 2, 'conscientiousness': 1}),
                        ('Avoid confrontation', {'neuroticism': 1, 'agreeableness': 1}),
                    ]
                }
            ]
            
            for i, q_data in enumerate(questions_data):
                question = PersonalityQuestion.objects.create(
                    test=test,
                    question_text=q_data['text'],
                    question_type=q_data['type'],
                    order=i
                )
                
                for choice_text, traits in q_data['choices']:
                    PersonalityChoice.objects.create(
                        question=question,
                        choice_text=choice_text,
                        personality_traits=traits,
                        points=1
                    )
            
            self.stdout.write(self.style.SUCCESS('Created questions and choices'))
        
        # Create personality-room mappings
        mappings_data = [
            ('Social Explorer', 'social', 'Perfect for outgoing individuals who love meeting new people and engaging in lively discussions'),
            ('Social Connector', 'social', 'Great for people who enjoy bringing others together and creating communities'),
            ('Social Leader', 'professional', 'Ideal for natural leaders who enjoy guiding conversations and group activities'),
            ('Creative Helper', 'creative', 'Perfect for creative individuals who enjoy helping others through artistic expression'),
            ('Creative Achiever', 'learning', 'Great for creative minds focused on learning and personal growth'),
            ('Reliable Supporter', 'support', 'Ideal for dependable individuals who provide emotional support to others'),
            ('Anxious Socializer', 'support', 'A welcoming space for those who want to socialize in a supportive environment'),
            ('Anxious Creator', 'creative', 'Perfect for creative individuals who need a supportive space to express themselves'),
            ('Organized Caregiver', 'support', 'Great for organized individuals who enjoy caring for others'),
        ]
        
        for personality_type, room_type, description in mappings_data:
            PersonalityRoomMapping.objects.get_or_create(
                personality_type=personality_type,
                room_type=room_type,
                defaults={'description': description, 'min_trait_score': 60.0}
            )
        
        self.stdout.write(self.style.SUCCESS('Created personality-room mappings'))
        
        # Create sample rooms if they don't exist
        sample_rooms = [
            'Social_Lounge',
            'Creative_Corner', 
            'Professional_Network',
            'Support_Circle',
            'Learning_Hub',
            'Gaming_Zone',
        ]
        
        for room_name in sample_rooms:
            Room.objects.get_or_create(name=room_name)
        
        self.stdout.write(self.style.SUCCESS('Created sample rooms'))
        self.stdout.write(self.style.SUCCESS('Sample personality test data created successfully!'))
