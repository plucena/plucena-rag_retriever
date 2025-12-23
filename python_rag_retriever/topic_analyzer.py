import pandas as pd
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.decomposition import NMF
import logging

class TopicAnalyzer:
    def __init__(self, n_topics=5, max_features=1000, max_df=0.95, min_df=2, random_state=42):
        """
        Initialize the topic analyzer with specified parameters
        
        Args:
            n_topics (int): Number of topics to extract
            max_features (int): Maximum number of features for TF-IDF
            max_df (float): Maximum document frequency for TF-IDF
            min_df (int): Minimum document frequency for TF-IDF
            random_state (int): Random state for reproducibility
        """
        self.n_topics = n_topics
        self.max_features = max_features
        self.max_df = max_df
        self.min_df = min_df
        self.random_state = random_state
        
        # Custom stop words list
        custom_stop_words = {
            '2024', '2025', 'able', 'about', 'actually', 'after', 'again', 'all', 'already', 'also', 
            'always', 'and', 'anna', 'another', 'any', 'applause', 'aqui', 'auch', 'are', 'art', 'back', 'basically', 
            'because', 'been', 'best', 'better', 'big', 'boy', 'business', 'but', 'can', 'ceo', 
            'child', 'children', 'chris', 'city', 'cloud', 'com', 'come', 'company', 'connor', 'del', 
            'could', 'crypto', 'da', 'dann', 'das', 'dass', 'data', 'david', 'day', 'days', 'deep', 'den', 'der', 'did', 
            'die', 'digital', 'dive', 'does', 'don', 'e', 'each', 'easy', 'eh', 'el', 'em', 'en', 'end', 'então', 'est', 'eu', 'even', 'every', 
            'example', 'excited', 'exciting', 'family', 'finale', 'first', 'follow', 'for', 'forward', 
            'founder', 'free', 'friends', 'from', 'full', 'further', 'gagan', 'gangan', 'gen', 'gente', 
            'get', 'getting', 'gm', 'GM', 'Gm', 'god', 'gonna', 'good', 'got', 'great', 'guy', 'guys', 'haben', 'had', 'has', 
            'have', 'head', 'her', 'here', 'hey', 'hier', 'him', 'his', 'honored', 'how', 'https', 'ich', 'image', 
            'importance', 'incredible', 'input', 'into', 'invited', 'isso', 'ist', 'its', 'ja', 'jack', 'james', 'join', 
            'joy', 'just', 'kids', 'kind', 'know', 'last', 'learn', 'learned', 'leraning', 'let', 
            'la', 'like', 'link', 'little', 'll', 'look', 'looking', 'looks', 'lopez', 'lot', 'love', 'lá', 'mais', 
            'make', 'mal', 'many', 'may', 'maybe', 'mean', 'mentioned', 'mercado', 'meu', 'michelle', 'might', 'milox', 
            'money', 'more', 'morning', 'most', 'much', 'music', 'na', 'não', 'nbsp', 'né', 'need', 'never', 'new', 'nicht', 
            'next', 'noch', 'not', 'now', 'okay', 'old', 'once', 'one', 'only', 'other', 'our', 'out', 
            'output', 'over', 'para', 'partner', 'past', 'people', 'phenomenal', 'pixel', 'please', 'por', 
            'practical', 'pretty', 'probably', 'problem', 'project', 'put', 'que', 'ready', 'really', 
            'reen', 'right', 'run', 'said', 'same', 'save', 'say', 'se', 'season', 'see', 'set', 'she', 
            'should', 'show', 'some', 'son', 'started', 'state', 'stop', 'students', 'stuff', 'such', 
            'sure', 'tá', 'take', 'também', 'team', 'technology', 'telegram', 'tem', 'term', 'than', 'thank', 'that', 'the', 
            'their', 'them', 'there', 'these', 'they', 'thing', 'things', 'think', 'this', 'those', 
            'three', 'time', 'today', 'together', 'too', 'top', 'two', 'uh', 'um', 'uma', 'und', 'use', 'using', 
            've', 'very', 'video', 'wallet', 'want', 'was', 'wave', 'awave', 'way', 'week', 'well', 'wenn', 'were', 'what', 'when', 
            'where', 'which', 'who', 'why', 'will', 'wir', 'with', 'won', 'work', 'working', 'world', 
            'would', 'yeah', 'year', 'years', 'yes', 'you', 'your', 'yunger', 'isn', 'start', 'www', 'guest', 'discusses', 'http', 'spreaker', 'speaks', 'sobre', 'interview', 'sponsored', 'episode sponsored', 'posts', 'et', 'amp'
        }
        
        # Combine with English stop words
        from sklearn.feature_extraction.text import ENGLISH_STOP_WORDS
        all_stop_words = ENGLISH_STOP_WORDS.union(custom_stop_words)

        # Initialize vectorizer and model
        self.vectorizer = TfidfVectorizer(
            max_features=self.max_features,
            max_df=self.max_df,
            min_df=self.min_df,
            stop_words=list(all_stop_words),
            lowercase=True,
            ngram_range=(1, 2)  # Include bigrams for better topic coherence
        )
        
        self.nmf_model = NMF(
            n_components=self.n_topics,
            random_state=self.random_state,
            max_iter=500,  # Increased iterations to improve convergence
            init='nndsvd',  # Better initialization method
            solver='mu'  # Multiplicative update solver for better stability
        )
    
    def preprocess_texts(self, texts):
        """
        Basic text preprocessing
        
        Args:
            texts (list): List of text documents
            
        Returns:
            list: Preprocessed texts
        """
        processed_texts = []
        for text in texts:
            if text and isinstance(text, str):
                # Basic cleaning - remove extra whitespace
                cleaned = ' '.join(text.split())
                processed_texts.append(cleaned)
            else:
                processed_texts.append("")
        
        return processed_texts
    
    def analyze_topics(self, texts, video_ids=None, titles=None, urls=None, summaries=None):
        """
        Perform topic modeling on the given texts
        
        Args:
            texts (list): List of text documents
            video_ids (list): Optional list of video IDs
            titles (list): Optional list of video titles
            urls (list): Optional list of video URLs
            summaries (list): Optional list of video summaries
            
        Returns:
            dict: Analysis results including topics, keywords, and document assignments
        """
        try:
            # Preprocess texts
            processed_texts = self.preprocess_texts(texts)
            
            # Filter out empty texts
            valid_indices = [i for i, text in enumerate(processed_texts) if text.strip()]
            
            if len(valid_indices) == 0:
                raise ValueError("No valid text documents found after preprocessing")
            
            if len(valid_indices) < self.n_topics:
                raise ValueError(f"Not enough valid documents ({len(valid_indices)}) for {self.n_topics} topics")
            
            valid_texts = [processed_texts[i] for i in valid_indices]
            valid_video_ids = [video_ids[i] if video_ids else f"doc_{i}" for i in valid_indices]
            valid_titles = [titles[i] if titles else f"Document {i}" for i in valid_indices]
            valid_urls = [urls[i] if urls else "" for i in valid_indices]
            valid_summaries = [summaries[i] if summaries else "" for i in valid_indices]
            
            # Vectorize texts using TF-IDF
            logging.info(f"Vectorizing {len(valid_texts)} documents...")
            tfidf_matrix = self.vectorizer.fit_transform(valid_texts)
            
            if tfidf_matrix.shape[1] == 0:
                raise ValueError("No valid features found after TF-IDF vectorization")
            
            # Fit NMF model
            logging.info(f"Fitting NMF model with {self.n_topics} topics...")
            doc_topic_matrix = self.nmf_model.fit_transform(tfidf_matrix)
            
            # Get feature names
            feature_names = self.vectorizer.get_feature_names_out()
            
            # Extract topics and their keywords
            topics = self._extract_topics(self.nmf_model.components_, feature_names)
            
            # Assign documents to topics
            document_assignments = self._assign_documents_to_topics(
                doc_topic_matrix, valid_video_ids, valid_titles, valid_urls, valid_summaries
            )
            
            # Add related videos to each topic (show ALL videos)
            topics = self._add_related_videos_to_topics(topics, document_assignments, max_videos_per_topic=None)
            
            # Calculate topic statistics
            topic_stats = self._calculate_topic_statistics(doc_topic_matrix)
            
            return {
                'success': True,
                'n_topics': self.n_topics,
                'n_documents': len(valid_texts),
                'n_features': tfidf_matrix.shape[1],
                'topics': topics,
                'document_assignments': document_assignments,
                'topic_statistics': topic_stats,
                'parameters': {
                    'max_features': self.max_features,
                    'max_df': self.max_df,
                    'min_df': self.min_df,
                    'n_topics': self.n_topics
                }
            }
            
        except Exception as e:
            logging.error(f"Error in topic analysis: {str(e)}")
            return {
                'success': False,
                'error': str(e)
            }
    
    def _extract_topics(self, components, feature_names, top_words=10):
        """Extract topics with their top keywords"""
        topics = []
        
        for topic_idx, topic in enumerate(components):
            # Get top words for this topic
            top_indices = topic.argsort()[-top_words:][::-1]
            top_words_with_weights = [
                {
                    'word': feature_names[i],
                    'weight': float(topic[i])
                }
                for i in top_indices
            ]
            
            topics.append({
                'topic_id': topic_idx + 1,
                'keywords': top_words_with_weights,
                'top_keywords': [feature_names[i] for i in top_indices[:5]]
            })
        
        return topics
    
    def _assign_documents_to_topics(self, doc_topic_matrix, video_ids, titles, urls, summaries):
        """Assign documents to their most probable topics"""
        assignments = []
        
        for doc_idx, doc_topics in enumerate(doc_topic_matrix):
            # Find the topic with highest probability
            best_topic = np.argmax(doc_topics)
            topic_probability = doc_topics[best_topic]
            
            assignments.append({
                'video_id': video_ids[doc_idx],
                'title': titles[doc_idx],
                'summary': summaries[doc_idx],
                'url': urls[doc_idx],
                'assigned_topic': int(best_topic + 1),
                'topic_probability': float(topic_probability),
                'all_topic_probabilities': [float(prob) for prob in doc_topics]
            })
        
        return assignments
    
    def _calculate_topic_statistics(self, doc_topic_matrix):
        """Calculate statistics for each topic"""
        stats = []
        
        for topic_idx in range(self.n_topics):
            topic_probs = doc_topic_matrix[:, topic_idx]
            
            # Count documents primarily assigned to this topic
            primary_assignments = np.argmax(doc_topic_matrix, axis=1)
            document_count = np.sum(primary_assignments == topic_idx)
            
            stats.append({
                'topic_id': topic_idx + 1,
                'document_count': int(document_count),
                'avg_probability': float(np.mean(topic_probs)),
                'max_probability': float(np.max(topic_probs)),
                'min_probability': float(np.min(topic_probs))
            })
        
        return stats
    
    def _add_related_videos_to_topics(self, topics, document_assignments, max_videos_per_topic=None):
        """Add related videos to each topic"""
        # Group videos by topic
        topic_videos = {}
        for assignment in document_assignments:
            topic_id = assignment['assigned_topic']
            if topic_id not in topic_videos:
                topic_videos[topic_id] = []
            topic_videos[topic_id].append({
                'video_id': assignment['video_id'],
                'title': assignment['title'],
                'url': assignment['url'],
                'probability': assignment['topic_probability']
            })
        
        # Sort videos by probability and add to topics
        for topic in topics:
            topic_id = topic['topic_id']
            if topic_id in topic_videos:
                # Sort by probability descending and return ALL videos (no limit)
                videos = sorted(topic_videos[topic_id], 
                              key=lambda x: x['probability'], 
                              reverse=True)
                if max_videos_per_topic is not None:
                    videos = videos[:max_videos_per_topic]
                topic['related_videos'] = videos
            else:
                topic['related_videos'] = []
        
        return topics
