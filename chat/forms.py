from django import forms
from django.contrib.auth.forms import UserCreationForm
from django.contrib.auth.models import User
from django.core.validators import RegexValidator
from .models import PersonalityQuestion, PersonalityChoice


class SignUpForm(UserCreationForm):
    email = forms.EmailField(
        max_length=254, 
        required=True,
        widget=forms.EmailInput(attrs={
            'class': 'form-input',
            'placeholder': 'Enter your email'
        })
    )
    username = forms.CharField(
        max_length=30,
        required=True,
        widget=forms.TextInput(attrs={
            'class': 'form-input',
            'placeholder': 'Choose a username'
        }),
        validators=[
            RegexValidator(
                regex='^[a-zA-Z0-9_]+$',
                message='Username can only contain letters, numbers, and underscores'
            )
        ]
    )
    
    class Meta:
        model = User
        fields = ('username', 'email', 'password1', 'password2')


class LoginForm(forms.Form):
    username = forms.CharField(
        max_length=30,
        widget=forms.TextInput(attrs={
            'class': 'form-input',
            'placeholder': 'Enter your username'
        })
    )
    password = forms.CharField(
        widget=forms.PasswordInput(attrs={
            'class': 'form-input',
            'placeholder': 'Enter your password'
        })
    )


class PersonalityTestForm(forms.Form):
    def __init__(self, *args, **kwargs):
        questions = kwargs.pop('questions', [])
        super().__init__(*args, **kwargs)
        
        for question in questions:
            field_name = f'question_{question.id}'
            
            if question.question_type == 'single':
                self.fields[field_name] = forms.ModelChoiceField(
                    queryset=question.choices.all(),
                    widget=forms.RadioSelect,
                    label=question.question_text,
                    required=True
                )
            elif question.question_type == 'multiple':
                self.fields[field_name] = forms.ModelMultipleChoiceField(
                    queryset=question.choices.all(),
                    widget=forms.CheckboxSelectMultiple,
                    label=question.question_text,
                    required=True
                )
            elif question.question_type == 'scale':
                self.fields[field_name] = forms.IntegerField(
                    widget=forms.NumberInput(attrs={
                        'min': 1, 'max': 5, 'class': 'form-range'
                    }),
                    label=question.question_text,
                    required=True
                )
            elif question.question_type == 'open':
                self.fields[field_name] = forms.CharField(
                    widget=forms.Textarea(attrs={
                        'rows': 3, 'class': 'form-textarea'
                    }),
                    label=question.question_text,
                    required=False
                )


class QuickPersonalityForm(forms.Form):
    # Quick 5-question personality test based on Big Five traits
    
    q1 = forms.ChoiceField(
        label="How do you feel in social situations?",
        choices=[
            ('1', 'I feel energized and enjoy being around people'),
            ('2', 'I prefer small groups or one-on-one conversations'),
            ('3', 'I need time alone to recharge after social events'),
            ('4', 'I avoid social situations when possible'),
            ('5', 'I feel anxious in most social situations')
        ],
        widget=forms.RadioSelect,
        required=True
    )
    
    q2 = forms.ChoiceField(
        label="How do you approach new experiences?",
        choices=[
            ('1', 'I love trying new things and exploring new ideas'),
            ('2', 'I enjoy some new experiences but prefer familiarity'),
            ('3', 'I prefer routine but can be persuaded to try new things'),
            ('4', 'I generally stick to what I know and like'),
            ('5', 'I strongly prefer familiar situations and resist change')
        ],
        widget=forms.RadioSelect,
        required=True
    )
    
    q3 = forms.ChoiceField(
        label="How do you handle responsibilities and deadlines?",
        choices=[
            ('1', 'I\'m very organized and always plan ahead'),
            ('2', 'I\'m generally organized but can be flexible'),
            ('3', 'I balance planning with spontaneity'),
            ('4', 'I tend to procrastinate but usually get things done'),
            ('5', 'I struggle with organization and deadlines')
        ],
        widget=forms.RadioSelect,
        required=True
    )
    
    q4 = forms.ChoiceField(
        label="How do you respond to others\' needs and feelings?",
        choices=[
            ('1', 'I\'m very empathetic and always try to help others'),
            ('2', 'I\'m generally caring and considerate of others'),
            ('3', 'I consider others but also think about myself'),
            ('4', 'I focus more on logic than emotions in decisions'),
            ('5', 'I prioritize my own needs over others\' feelings')
        ],
        widget=forms.RadioSelect,
        required=True
    )
    
    q5 = forms.ChoiceField(
        label="How do you handle stress and pressure?",
        choices=[
            ('1', 'I stay calm and handle stress well'),
            ('2', 'I get nervous but can manage stress effectively'),
            ('3', 'I feel stressed but can usually cope'),
            ('4', 'I often feel overwhelmed by stress'),
            ('5', 'I frequently feel anxious and struggle with pressure')
        ],
        widget=forms.RadioSelect,
        required=True
    )
