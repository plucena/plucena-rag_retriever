
// TikTok Trends Dashboard JavaScript

let trendsData = null;
let loadingModal = null;

document.addEventListener('DOMContentLoaded', function() {
    loadingModal = new bootstrap.Modal(document.getElementById('loadingModal'));
    
    // Load initial trends data
    loadTrendsData();
    
    // Set up refresh button
    document.getElementById('refreshTrends').addEventListener('click', function() {
        loadTrendsData();
    });
    
    // Auto-refresh every 5 minutes
    setInterval(loadTrendsData, 5 * 60 * 1000);
});

function loadTrendsData() {
    showLoading();
    
    // Use the existing TikTok analysis endpoint with optimized parameters for trends
    const requestData = {
        n_topics: 8, // More topics for better trend detection
        max_features: 2000, // More features for comprehensive analysis
        limit: 500 // Larger sample for trend accuracy
    };
    
    fetch('/api/analyze-tiktok', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestData)
    })
    .then(response => response.json())
    .then(data => {
        hideLoading();
        if (data.error) {
            showError(data.error);
        } else {
            trendsData = data;
            displayTrends(data);
            updateLastUpdated();
        }
    })
    .catch(error => {
        hideLoading();
        showError('Failed to load trends: ' + error.message);
    });
}

function showLoading() {
    loadingModal.show();
}

function hideLoading() {
    loadingModal.hide();
}

function showError(message) {
    // Create and show error toast
    const toastHtml = `
        <div class="toast align-items-center text-white bg-danger border-0" role="alert">
            <div class="d-flex">
                <div class="toast-body">
                    <i class="fas fa-exclamation-triangle me-2"></i>
                    ${message}
                </div>
                <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button>
            </div>
        </div>
    `;
    
    const toastContainer = document.createElement('div');
    toastContainer.className = 'position-fixed top-0 end-0 p-3';
    toastContainer.style.zIndex = '1080';
    toastContainer.innerHTML = toastHtml;
    
    document.body.appendChild(toastContainer);
    const toast = new bootstrap.Toast(toastContainer.querySelector('.toast'));
    toast.show();
    
    // Remove container after toast is hidden
    setTimeout(() => document.body.removeChild(toastContainer), 5000);
}

function displayTrends(data) {
    // Update stats
    document.getElementById('trendingTopicsCount').textContent = data.n_topics;
    
    // Display trending topics
    displayTrendingTopics(data.topics);
    
    // Display popular videos
    displayPopularVideos(data.document_assignments);
    
    // Display keywords cloud
    displayKeywordsCloud(data.topics);
}

function displayTrendingTopics(topics) {
    const container = document.getElementById('trendingTopicsContainer');
    container.innerHTML = '';
    
    // Sort topics by engagement (document count)
    const sortedTopics = topics.sort((a, b) => {
        const statsA = trendsData.topic_statistics.find(s => s.topic_id === a.topic_id) || {};
        const statsB = trendsData.topic_statistics.find(s => s.topic_id === b.topic_id) || {};
        return (statsB.document_count || 0) - (statsA.document_count || 0);
    });
    
    sortedTopics.forEach((topic, index) => {
        const stats = trendsData.topic_statistics.find(s => s.topic_id === topic.topic_id) || {};
        const trendIcon = getTrendIcon(index);
        const trendColor = getTrendColor(index);
        
        const topicElement = document.createElement('div');
        topicElement.className = 'trend-item mb-3';
        topicElement.innerHTML = `
            <div class="card bg-secondary border-light">
                <div class="card-body">
                    <div class="d-flex justify-content-between align-items-start">
                        <div class="flex-grow-1">
                            <h6 class="card-title mb-2">
                                <span class="badge ${trendColor} me-2">#${index + 1}</span>
                                <i class="${trendIcon} me-2"></i>
                                ${topic.top_keywords.slice(0, 3).join(', ')}
                            </h6>
                            <div class="d-flex flex-wrap gap-1 mb-2">
                                ${topic.keywords.slice(0, 8).map(kw => 
                                    `<span class="badge bg-dark border" style="font-size: 0.7em;">
                                        ${kw.word}
                                    </span>`
                                ).join('')}
                            </div>
                            <small class="text-muted">
                                ${stats.document_count || 0} videos • 
                                ${((stats.avg_probability || 0) * 100).toFixed(1)}% avg confidence
                            </small>
                        </div>
                        <div class="text-end">
                            <div class="trend-score ${trendColor.replace('bg-', 'text-')}">
                                ${calculateTrendScore(stats)}
                            </div>
                            <small class="text-muted">Trend Score</small>
                        </div>
                    </div>
                </div>
            </div>
        `;
        container.appendChild(topicElement);
    });
}

function displayPopularVideos(documentAssignments) {
    const container = document.getElementById('popularVideosContainer');
    container.innerHTML = '';
    
    // Sort videos by topic probability (engagement indicator)
    const sortedVideos = documentAssignments
        .sort((a, b) => b.topic_probability - a.topic_probability)
        .slice(0, 10); // Top 10 most confident assignments
    
    sortedVideos.forEach((video, index) => {
        const videoElement = document.createElement('div');
        videoElement.className = 'popular-video mb-2';
        videoElement.innerHTML = `
            <div class="card bg-secondary border-light">
                <div class="card-body py-2">
                    <div class="d-flex justify-content-between align-items-center">
                        <div class="flex-grow-1">
                            <h6 class="mb-1">
                                <span class="badge bg-warning text-dark me-2">${index + 1}</span>
                                <a href="${video.url}" class="text-decoration-none text-light">
                                    ${video.title}
                                </a>
                            </h6>
                            <small class="text-muted">
                                Topic ${video.assigned_topic} • 
                                ${(video.topic_probability * 100).toFixed(1)}% confidence
                            </small>
                        </div>
                        <div class="text-end">
                            <span class="badge bg-success">
                                ${(video.topic_probability * 100).toFixed(0)}%
                            </span>
                        </div>
                    </div>
                </div>
            </div>
        `;
        container.appendChild(videoElement);
    });
}

function displayKeywordsCloud(topics) {
    const container = document.getElementById('keywordsCloudContainer');
    container.innerHTML = '';
    
    // Collect all keywords with their weights
    const allKeywords = [];
    topics.forEach(topic => {
        const stats = trendsData.topic_statistics.find(s => s.topic_id === topic.topic_id) || {};
        topic.keywords.forEach(kw => {
            allKeywords.push({
                word: kw.word,
                weight: kw.weight * (stats.document_count || 1), // Weight by topic popularity
                topic_id: topic.topic_id
            });
        });
    });
    
    // Sort and take top keywords
    const topKeywords = allKeywords
        .sort((a, b) => b.weight - a.weight)
        .slice(0, 30);
    
    // Create keyword cloud
    const cloudElement = document.createElement('div');
    cloudElement.className = 'keywords-cloud';
    
    topKeywords.forEach((keyword, index) => {
        const fontSize = Math.max(0.8, Math.min(2.5, keyword.weight * 20)); // Scale font size
        const color = getKeywordColor(index);
        
        const keywordSpan = document.createElement('span');
        keywordSpan.className = `keyword-item me-2 mb-2 d-inline-block ${color}`;
        keywordSpan.style.fontSize = `${fontSize}em`;
        keywordSpan.style.cursor = 'pointer';
        keywordSpan.textContent = keyword.word;
        keywordSpan.title = `Topic ${keyword.topic_id} • Weight: ${(keyword.weight * 100).toFixed(1)}%`;
        
        cloudElement.appendChild(keywordSpan);
    });
    
    container.appendChild(cloudElement);
}

function getTrendIcon(index) {
    const icons = [
        'fas fa-fire', 'fas fa-star', 'fas fa-bolt', 'fas fa-rocket',
        'fas fa-gem', 'fas fa-crown', 'fas fa-heart', 'fas fa-thumbs-up'
    ];
    return icons[index] || 'fas fa-hashtag';
}

function getTrendColor(index) {
    const colors = [
        'bg-danger', 'bg-warning', 'bg-success', 'bg-info',
        'bg-primary', 'bg-secondary', 'bg-dark', 'bg-light'
    ];
    return colors[index] || 'bg-secondary';
}

function getKeywordColor(index) {
    const colors = [
        'text-danger', 'text-warning', 'text-success', 'text-info',
        'text-primary', 'text-light', 'text-secondary'
    ];
    return colors[index % colors.length];
}

function calculateTrendScore(stats) {
    const docCount = stats.document_count || 0;
    const avgProb = stats.avg_probability || 0;
    const score = (docCount * avgProb * 100).toFixed(0);
    return score;
}

function updateLastUpdated() {
    const now = new Date();
    const timeString = now.toLocaleTimeString('en-US', { 
        hour12: false, 
        hour: '2-digit', 
        minute: '2-digit' 
    });
    document.getElementById('lastUpdated').textContent = timeString;
}
