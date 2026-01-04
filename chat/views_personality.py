from django.shortcuts import render, redirect, get_object_or_404
from django.contrib.auth.decorators import login_required
from django.contrib import messages
from django.http import JsonResponse
from django.urls import reverse
from django.db.models import Avg, Count
from django.views.decorators.csrf import csrf_exempt
from .models import (
    PersonalityTest, PersonalityQuestion, PersonalityChoice,
    UserPersonalityProfile, PersonalityRoomMapping, Room,
    UserTestResponse
)
from .forms import QuickPersonalityForm, PersonalityTestForm
import json


def personality_test_home(request):
    """Home page for personality tests"""
    tests = PersonalityTest.objects.filter(is_active=True)
    return render(request, 'chat/personality/home.html', {'tests': tests})


@csrf_exempt
@login_required
def quick_personality_test(request):
    """Quick 5-question personality test"""
    if request.method == 'POST':
        form = QuickPersonalityForm(request.POST)
        if form.is_valid():
            # Calculate personality scores based on answers
            scores = calculate_personality_scores(form.cleaned_data)
            
            # Determine personality type
            personality_type = determine_personality_type(scores)
            
            # Save or update user profile
            profile, created = UserPersonalityProfile.objects.get_or_create(
                user=request.user
            )
            profile.extraversion = scores.get('extraversion', 0)
            profile.agreeableness = scores.get('agreeableness', 0)
            profile.conscientiousness = scores.get('conscientiousness', 0)
            profile.neuroticism = scores.get('neuroticism', 0)
            profile.openness = scores.get('openness', 0)
            profile.personality_type = personality_type
            profile.save()
            
            # Get recommended rooms
            recommended_rooms = get_recommended_rooms(personality_type, scores)
            
            return render(request, 'chat/personality/results.html', {
                'scores': scores,
                'personality_type': personality_type,
                'recommended_rooms': recommended_rooms,
                'profile': profile
            })
    else:
        form = QuickPersonalityForm()
    
    return render(request, 'chat/personality/quick_test.html', {'form': form})


@login_required
def detailed_personality_test(request, test_id):
    """Detailed personality test with custom questions"""
    test = get_object_or_404(PersonalityTest, id=test_id, is_active=True)
    questions = test.questions.all()
    
    if request.method == 'POST':
        form = PersonalityTestForm(request.POST, questions=questions)
        if form.is_valid():
            # Process responses and calculate scores
            scores = process_detailed_test_responses(form.cleaned_data, questions)
            
            # Save responses
            save_test_responses(request.user, test, form.cleaned_data, questions)
            
            # Update user profile
            personality_type = determine_personality_type(scores)
            profile, created = UserPersonalityProfile.objects.get_or_create(
                user=request.user
            )
            profile.extraversion = scores.get('extraversion', 0)
            profile.agreeableness = scores.get('agreeableness', 0)
            profile.conscientiousness = scores.get('conscientiousness', 0)
            profile.neuroticism = scores.get('neuroticism', 0)
            profile.openness = scores.get('openness', 0)
            profile.personality_type = personality_type
            profile.save()
            
            # Get recommendations
            recommended_rooms = get_recommended_rooms(personality_type, scores)
            
            return render(request, 'chat/personality/results.html', {
                'scores': scores,
                'personality_type': personality_type,
                'recommended_rooms': recommended_rooms,
                'profile': profile,
                'test': test
            })
    else:
        form = PersonalityTestForm(questions=questions)
    
    return render(request, 'chat/personality/detailed_test.html', {
        'form': form,
        'test': test,
        'questions': questions
    })


@login_required
def my_personality_profile(request):
    """View user's personality profile and recommendations"""
    try:
        profile = request.user.userpersonalityprofile
        scores = {
            'extraversion': profile.extraversion,
            'agreeableness': profile.agreeableness,
            'conscientiousness': profile.conscientiousness,
            'neuroticism': profile.neuroticism,
            'openness': profile.openness
        }
        recommended_rooms = get_recommended_rooms(profile.personality_type, scores)
        
        return render(request, 'chat/personality/profile.html', {
            'profile': profile,
            'scores': scores,
            'recommended_rooms': recommended_rooms
        })
    except UserPersonalityProfile.DoesNotExist:
        return redirect('quick_personality_test')


def calculate_personality_scores(form_data):
    """Calculate Big Five personality scores from quick test answers"""
    scores = {
        'extraversion': 0,
        'agreeableness': 0,
        'conscientiousness': 0,
        'neuroticism': 0,
        'openness': 0
    }
    
    # Q1: Social situations -> Extraversion (reverse scored)
    q1_score = int(form_data['q1'])
    scores['extraversion'] = (6 - q1_score) * 20  # Convert to 0-100 scale
    
    # Q2: New experiences -> Openness (reverse scored)
    q2_score = int(form_data['q2'])
    scores['openness'] = (6 - q2_score) * 20
    
    # Q3: Responsibilities -> Conscientiousness (reverse scored)
    q3_score = int(form_data['q3'])
    scores['conscientiousness'] = (6 - q3_score) * 20
    
    # Q4: Others' feelings -> Agreeableness (reverse scored)
    q4_score = int(form_data['q4'])
    scores['agreeableness'] = (6 - q4_score) * 20
    
    # Q5: Stress -> Neuroticism (normal scoring)
    q5_score = int(form_data['q5'])
    scores['neuroticism'] = q5_score * 20
    
    return scores


def determine_personality_type(scores):
    """Determine personality type based on dominant traits"""
    traits = {
        'Extraverted': scores['extraversion'],
        'Agreeable': scores['agreeableness'],
        'Conscientious': scores['conscientiousness'],
        'Neurotic': scores['neuroticism'],
        'Open': scores['openness']
    }
    
    dominant = max(traits, key=traits.get)
    
    # Create personality type combinations
    secondary = max([k for k in traits.keys() if k != dominant], 
                   key=lambda k: traits[k])
    
    personality_types = {
        ('Extraverted', 'Open'): 'Social Explorer',
        ('Extraverted', 'Agreeable'): 'Social Connector',
        ('Extraverted', 'Conscientious'): 'Social Leader',
        ('Open', 'Agreeable'): 'Creative Helper',
        ('Open', 'Conscientious'): 'Creative Achiever',
        ('Agreeable', 'Conscientious'): 'Reliable Supporter',
        ('Neurotic', 'Extraverted'): 'Anxious Socializer',
        ('Neurotic', 'Open'): 'Anxious Creator',
        ('Conscientious', 'Agreeable'): 'Organized Caregiver',
    }
    
    type_key = (dominant, secondary)
    return personality_types.get(type_key, f'{dominant} Individual')


def get_recommended_rooms(personality_type, scores):
    """Get room recommendations based on personality type"""
    mappings = {
        'Social Explorer': ['social', 'creative'],
        'Social Connector': ['social', 'support'],
        'Social Leader': ['professional', 'social'],
        'Creative Helper': ['creative', 'support'],
        'Creative Achiever': ['creative', 'learning'],
        'Reliable Supporter': ['support', 'professional'],
        'Anxious Socializer': ['support', 'social'],
        'Anxious Creator': ['creative', 'support'],
        'Organized Caregiver': ['support', 'professional'],
    }
    
    room_types = mappings.get(personality_type, ['social'])
    
    # Get available rooms for each type
    recommended_rooms = []
    for room_type in room_types:
        rooms = Room.objects.filter(name__icontains=room_type)[:2]
        recommended_rooms.extend(rooms)
    
    # If no specific rooms found, recommend general rooms
    if not recommended_rooms:
        recommended_rooms = Room.objects.all()[:3]
    
    return recommended_rooms


def process_detailed_test_responses(form_data, questions):
    """Process detailed test responses and calculate scores"""
    scores = {
        'extraversion': 50,  # Default to middle values
        'agreeableness': 50,
        'conscientiousness': 50,
        'neuroticism': 50,
        'openness': 50
    }
    
    for question in questions:
        field_name = f'question_{question.id}'
        if field_name in form_data:
            answer = form_data[field_name]
            
            if question.question_type == 'single' and hasattr(answer, 'personality_traits'):
                # Add traits from selected choice
                traits = answer.personality_traits or {}
                for trait, value in traits.items():
                    if trait.lower() in scores:
                        scores[trait.lower()] += value
            
            elif question.question_type == 'scale':
                # Scale questions directly affect traits
                scale_value = int(answer)
                # Map question to trait based on content (simplified)
                if 'social' in question.question_text.lower():
                    scores['extraversion'] += (scale_value - 3) * 10
                elif 'new' in question.question_text.lower() or 'experience' in question.question_text.lower():
                    scores['openness'] += (scale_value - 3) * 10
                elif 'organize' in question.question_text.lower() or 'responsibility' in question.question_text.lower():
                    scores['conscientiousness'] += (scale_value - 3) * 10
                elif 'feel' in question.question_text.lower() or 'help' in question.question_text.lower():
                    scores['agreeableness'] += (scale_value - 3) * 10
                elif 'stress' in question.question_text.lower() or 'anxious' in question.question_text.lower():
                    scores['neuroticism'] += (scale_value - 3) * 10
    
    # Ensure scores are within 0-100 range
    for key in scores:
        scores[key] = max(0, min(100, scores[key]))
    
    return scores


def save_test_responses(user, test, form_data, questions):
    """Save user responses to detailed test"""
    UserTestResponse.objects.filter(user=user, test=test).delete()
    
    for question in questions:
        field_name = f'question_{question.id}'
        if field_name in form_data:
            answer = form_data[field_name]
            
            response = UserTestResponse(
                user=user,
                test=test,
                question=question
            )
            
            if question.question_type == 'single':
                response.choice = answer
            elif question.question_type == 'multiple':
                # For multiple choice, save each choice separately
                for choice in answer:
                    response.pk = None
                    response.choice = choice
                    response.save()
                continue
            elif question.question_type == 'scale':
                response.scale_answer = int(answer)
            elif question.question_type == 'open':
                response.open_answer = answer
            
            response.save()


@login_required
def join_recommended_room(request, room_id):
    """Join a recommended room"""
    room = get_object_or_404(Room, id=room_id)
    
    # Create room recommendation record
    from .models import RoomRecommendation
    RoomRecommendation.objects.get_or_create(
        user=request.user,
        room=room,
        defaults={'score': 0.8, 'reason': 'Personality-based recommendation'}
    )
    
    messages.success(request, f'Joining {room.name} based on your personality profile!')
    return redirect('chat-room', room_name=room.name)
