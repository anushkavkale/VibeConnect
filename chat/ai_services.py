import os
import json
import re
from typing import Dict, List, Tuple, Optional
import openai
from textblob import TextBlob
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from sklearn.naive_bayes import MultinomialNB
from sklearn.pipeline import Pipeline
import nltk
from nltk.sentiment.vader import SentimentIntensityAnalyzer
import numpy as np
from .config import OPENAI_API_KEY, AI_MODEL, AI_MAX_TOKENS, AI_TEMPERATURE

# Download required NLTK data
try:
    nltk.data.find('sentiment/vader_lexicon.zip')
except LookupError:
    nltk.download('vader_lexicon')

class AIService:
    """Main AI Service class for chat application"""
    
    def __init__(self):
        self.openai_client = None
        self.sentiment_analyzer = SentimentIntensityAnalyzer()
        self.toxicity_classifier = self._train_toxicity_classifier()
        self.room_recommendations = {}
        
        # Initialize OpenAI if API key is available
        openai_api_key = os.getenv('OPENAI_API_KEY') or OPENAI_API_KEY
        if openai_api_key and openai_api_key != "your-openai-api-key-here":
            self.openai_client = openai.OpenAI(api_key=openai_api_key)
    
    def _train_toxicity_classifier(self):
        """Train a simple toxicity detection classifier"""
        # Sample toxic and non-toxic messages for training
        toxic_messages = [
            "you are stupid", "idiot", "hate you", "kill yourself", 
            "damn you", "fool", "moron", "dumb", "loser"
        ]
        non_toxic_messages = [
            "hello everyone", "how are you", "nice to meet you", 
            "good morning", "thank you", "have a great day",
            "I agree", "that's interesting", "cool", "awesome"
        ]
        
        # Prepare training data
        X = toxic_messages + non_toxic_messages
        y = [1] * len(toxic_messages) + [0] * len(non_toxic_messages)
        
        # Create and train classifier
        classifier = Pipeline([
            ('vectorizer', TfidfVectorizer(max_features=1000)),
            ('classifier', MultinomialNB())
        ])
        
        classifier.fit(X, y)
        return classifier
    
    def chatbot_response(self, message: str, context: str = "") -> str:
        """Generate AI chatbot response using OpenAI"""
        if not self.openai_client:
            return "AI Assistant: I'm currently offline. Please set up OpenAI API key to enable AI responses."
        
        try:
            # Create context-aware prompt
            system_prompt = """You are a helpful AI assistant in a chat application. 
            Be friendly, helpful, and keep responses concise (under 100 words).
            If users ask for help, provide guidance about using the chat features."""
            
            messages = [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": f"Context: {context}\n\nUser message: {message}"}
            ]
            
            response = self.openai_client.chat.completions.create(
                model=AI_MODEL,
                messages=messages,
                max_tokens=AI_MAX_TOKENS,
                temperature=AI_TEMPERATURE
            )
            
            return response.choices[0].message.content.strip()
            
        except Exception as e:
            return f"AI Assistant: Sorry, I encountered an error: {str(e)}"
    
    def analyze_sentiment(self, message: str) -> Dict[str, float]:
        """Analyze sentiment of a message"""
        # Using VADER sentiment analysis
        vader_scores = self.sentiment_analyzer.polarity_scores(message)
        
        # Using TextBlob for additional analysis
        blob = TextBlob(message)
        textblob_polarity = blob.sentiment.polarity
        textblob_subjectivity = blob.sentiment.subjectivity
        
        # Combine scores
        return {
            'vader_compound': vader_scores['compound'],
            'vader_positive': vader_scores['pos'],
            'vader_negative': vader_scores['neg'],
            'vader_neutral': vader_scores['neu'],
            'textblob_polarity': textblob_polarity,
            'textblob_subjectivity': textblob_subjectivity,
            'overall_sentiment': self._get_overall_sentiment(vader_scores['compound'], textblob_polarity)
        }
    
    def _get_overall_sentiment(self, vader_compound: float, textblob_polarity: float) -> str:
        """Determine overall sentiment from multiple analyzers"""
        avg_sentiment = (vader_compound + textblob_polarity) / 2
        
        if avg_sentiment > 0.1:
            return 'positive'
        elif avg_sentiment < -0.1:
            return 'negative'
        else:
            return 'neutral'
    
    def detect_toxicity(self, message: str) -> Dict[str, any]:
        """Detect toxicity in a message"""
        # Preprocess message
        cleaned_message = self._clean_text(message)
        
        # Predict toxicity
        toxicity_score = self.toxicity_classifier.predict_proba([cleaned_message])[0]
        is_toxic = self.toxicity_classifier.predict([cleaned_message])[0]
        
        # Additional keyword-based detection
        toxic_keywords = ['hate', 'kill', 'stupid', 'idiot', 'moron', 'dumb', 'loser']
        keyword_matches = [word for word in toxic_keywords if word in cleaned_message.lower()]
        
        return {
            'is_toxic': bool(is_toxic),
            'toxicity_score': float(toxicity_score[1]),  # Probability of being toxic
            'confidence': float(max(toxicity_score)),
            'toxic_keywords': keyword_matches,
            'should_filter': bool(is_toxic) or len(keyword_matches) > 0
        }
    
    def _clean_text(self, text: str) -> str:
        """Clean text for analysis"""
        # Remove special characters and convert to lowercase
        text = re.sub(r'[^a-zA-Z\s]', '', text)
        return text.lower().strip()
    
    def recommend_rooms(self, user_id: int, user_rooms: List[str], all_rooms: List[str]) -> List[Dict[str, any]]:
        """Recommend rooms based on user behavior and room popularity"""
        recommendations = []
        
        # Calculate room popularity (simplified - in production, use actual metrics)
        room_scores = {}
        for room in all_rooms:
            # Simulate popularity based on room name characteristics
            score = 0
            
            # Boost score for rooms with common topics
            if any(keyword in room.lower() for keyword in ['general', 'chat', 'random', 'social']):
                score += 0.3
            
            # Boost score for rooms user hasn't joined
            if room not in user_rooms:
                score += 0.5
            
            # Add some randomness for variety
            score += np.random.uniform(0, 0.2)
            
            room_scores[room] = score
        
        # Sort rooms by score
        sorted_rooms = sorted(room_scores.items(), key=lambda x: x[1], reverse=True)
        
        # Create recommendations
        for room_name, score in sorted_rooms[:5]:  # Top 5 recommendations
            if room_name not in user_rooms:  # Only recommend rooms user hasn't joined
                recommendations.append({
                    'room_name': room_name,
                    'score': score,
                    'reason': self._get_recommendation_reason(room_name, score)
                })
        
        return recommendations
    
    def _get_recommendation_reason(self, room_name: str, score: float) -> str:
        """Get reason for room recommendation"""
        if score > 0.6:
            return "Highly popular room"
        elif 'general' in room_name.lower():
            return "Great for general conversation"
        elif 'tech' in room_name.lower():
            return "Perfect for tech discussions"
        else:
            return "Trending room"
    
    def process_message_with_ai(self, message: str, user_id: int, room_name: str) -> Dict[str, any]:
        """Process message through all AI services"""
        # Sentiment analysis
        sentiment = self.analyze_sentiment(message)
        
        # Toxicity detection
        toxicity = self.detect_toxicity(message)
        
        # Determine if message should be flagged
        should_flag = toxicity['should_filter'] or sentiment['overall_sentiment'] == 'negative'
        
        return {
            'sentiment': sentiment,
            'toxicity': toxicity,
            'should_flag': should_flag,
            'ai_response': self.chatbot_response(message, f"Room: {room_name}") if '@ai' in message.lower() else None
        }

# Global AI service instance
ai_service = AIService()
