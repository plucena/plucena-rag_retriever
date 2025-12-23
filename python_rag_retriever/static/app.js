// Global variables to store analysis results
let currentResults = null;
let currentWeeklyResults = null;
let currentDocumentPage = 1;
let documentsPerPage = 50;
let allDocuments = [];

// DOM elements
const analysisForm = document.getElementById('analysisForm');
const loadingSection = document.getElementById('loadingSection');
const errorSection = document.getElementById('errorSection');
const resultsSection = document.getElementById('resultsSection');
const weeklyResultsSection = document.getElementById('weeklyResultsSection');
const analyzeBtn = document.getElementById('analyzeBtn');

// Initialize event handlers
document.addEventListener('DOMContentLoaded', function() {
    // Analysis type is now always weekly (hidden field)
    const weeklyOptions = document.getElementById('weeklyOptions');
    if (weeklyOptions) {
        weeklyOptions.style.display = 'block';
    }
});

// Database viewer function
async function viewDatabaseResults() {
    try {
        showLoading();
        
        const response = await fetch('/api/database-records');
        const data = await response.json();
        
        if (data.success) {
            displayDatabaseResults(data);
        } else {
            showError(`Database error: ${data.error}`);
        }
    } catch (error) {
        console.error('Database fetch error:', error);
        showError(`Failed to fetch database records: ${error.message}`);
    } finally {
        hideLoading();
    }
}

function displayDatabaseResults(data) {
    // Hide other sections and show database results
    hideResults();
    hideWeeklyResults();
    
    // Create or update database results section
    let dbSection = document.getElementById('databaseResultsSection');
    if (!dbSection) {
        dbSection = document.createElement('div');
        dbSection.id = 'databaseResultsSection';
        dbSection.className = 'card mb-4';
        document.querySelector('.col-lg-8').appendChild(dbSection);
    }
    
    dbSection.style.display = 'block';
    dbSection.innerHTML = `
        <div class="card-header d-flex justify-content-between align-items-center">
            <h5 class="card-title mb-0">
                <i class="fas fa-database"></i>
                Cached Weekly Analyses (${data.count} found)
            </h5>
            <button class="btn btn-outline-secondary btn-sm" onclick="hideDatabaseResults()">
                <i class="fas fa-times"></i> Close
            </button>
        </div>
        <div class="card-body">
            ${data.count === 0 ? 
                '<p class="text-muted">No cached analyses found. Run a weekly analysis first.</p>' :
                generateCachedAnalysesList(data.analyses)
            }
        </div>
    `;
}

function generateCachedAnalysesList(analyses) {
    if (!analyses || analyses.length === 0) {
        return '<p class="text-muted">No saved analyses to display.</p>';
    }
    
    return analyses.map(analysis => generateWeeklyAnalysisCard(analysis)).join('');
}

function generateWeeklyAnalysisCard(analysis) {
    const topics = analysis.topics || [];
    const cacheType = analysis.cache_type || 'unknown';
    const totalVideos = topics.reduce((sum, topic) => sum + (topic.related_videos ? topic.related_videos.length : 0), 0);
    
    return `
        <div class="card mb-3 bg-dark">
            <div class="card-body">
                <div class="row mb-2">
                    <div class="col-md-12">
                        <h6 class="mb-1">
                            <span class="badge bg-success">${analysis.week_key}</span>
                            <small class="text-muted ms-2">
                                ${topics.length} topics, ${totalVideos} videos
                                ${cacheType !== 'unknown' ? ` (${cacheType})` : ''}
                            </small>
                        </h6>
                    </div>
                </div>
                
                ${topics.length > 0 ? `
                    <div class="mt-3">
                        <strong class="text-light">Topics with Videos:</strong>
                        <div class="row mt-2">
                            ${topics.map((topic, idx) => {
                                const keywords = Array.isArray(topic.keywords) ? 
                                    topic.keywords.map(k => typeof k === 'object' ? k.word : k).slice(0, 8).join(', ') : 
                                    'No keywords';
                                const videos = topic.related_videos || [];
                                
                                return `
                                <div class="col-md-12 mb-3">
                                    <div class="p-3 bg-secondary rounded">
                                        <div class="d-flex justify-content-between align-items-center mb-2">
                                            <div>
                                                <div class="fw-bold text-warning">Topic ${topic.topic_id || idx + 1}</div>
                                                <div class="small text-light">${keywords}</div>
                                            </div>
                                            <div class="d-flex gap-2 align-items-center">
                                                <span class="badge bg-info">${videos.length} videos</span>
                                                <button class="btn btn-sm btn-outline-light" onclick="exportContext(${topic.topic_id || idx + 1}, '${analysis.week_key}')">
                                                    <i class="fas fa-file-export"></i> Export Context
                                                </button>
                                                <button class="btn btn-sm btn-outline-warning" onclick="exportArticleIdeas(${topic.topic_id || idx + 1}, '${analysis.week_key}')">
                                                    <i class="fas fa-lightbulb"></i> Generate Ideas
                                                </button>
                                            </div>
                                        </div>
                                        
                                        ${videos.length > 0 ? `
                                            <div style="max-height: 400px; overflow-y: auto;" class="mt-2">
                                                <table class="table table-sm table-dark table-striped mb-0">
                                                    <thead>
                                                        <tr>
                                                            <th class="small">Video URL</th>
                                                            <th class="small">Channel Name</th>
                                                            <th class="small text-end" style="width: 100px;">Probability</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        ${videos.map(v => `
                                                            <tr>
                                                                <td class="small">
                                                                    <a href="${v.url}" target="_blank" class="text-info text-decoration-none text-truncate d-block" style="max-width: 400px;" title="${v.video_id}">
                                                                        ${v.video_id}
                                                                    </a>
                                                                </td>
                                                                <td class="small text-white">${v.channel_name || 'Unknown'}</td>
                                                                <td class="small text-warning text-end">${(v.probability * 100).toFixed(2)}%</td>
                                                            </tr>
                                                        `).join('')}
                                                    </tbody>
                                                </table>
                                            </div>
                                        ` : '<div class="small text-muted">No videos assigned to this topic</div>'}
                                    </div>
                                </div>
                            `}).join('')}
                        </div>
                    </div>
                ` : '<p class="text-muted small mb-0">No topic data available</p>'}
            </div>
        </div>
    `;
}

function hideDatabaseResults() {
    const dbSection = document.getElementById('databaseResultsSection');
    if (dbSection) {
        dbSection.style.display = 'none';
    }
}

// Form submission handler
analysisForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const analysisType = document.getElementById('analysisType')?.value || 'weekly';
    
    if (analysisType === 'weekly') {
        await performWeeklyAnalysis();
    } else {
        await performAnalysis();
    }
});

function handleAnalysisTypeChange() {
    const selectedType = document.getElementById('analysisType')?.value || 'weekly';
    const regularOptions = document.getElementById('regularOptions');
    const weeklyOptions = document.getElementById('weeklyOptions');
    const analyzeBtn = document.getElementById('analyzeBtn');
    
    if (selectedType === 'weekly') {
        regularOptions.style.display = 'none';
        weeklyOptions.style.display = 'block';
        analyzeBtn.innerHTML = '<i class="fas fa-calendar-week"></i> Start Weekly Analysis';
        hideResults();
    } else {
        regularOptions.style.display = 'block';
        weeklyOptions.style.display = 'none';
        analyzeBtn.innerHTML = '<i class="fas fa-play"></i> Start Analysis';
        hideWeeklyResults();
    }
}

// Perform topic analysis
async function performAnalysis() {
    // Get form values
    const nTopics = parseInt(document.getElementById('nTopics').value);
    const maxFeatures = parseInt(document.getElementById('maxFeatures').value);
    const documentLimit = parseInt(document.getElementById('documentLimit').value);

    // Validate inputs
    if (nTopics < 1 || nTopics > 50) {
        showError('Number of topics must be between 1 and 50');
        return;
    }
    
    if (maxFeatures < 10 || maxFeatures > 50000) {
        showError('Max features must be between 10 and 50000');
        return;
    }
    
    if (documentLimit < 10 || documentLimit > 20000) {
        showError('Document limit must be between 10 and 20000');
        return;
    }

    // Show loading state
    showLoading();
    hideError();
    hideWeeklyResults();

    try {
        const response = await fetch('/api/analyze', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                n_topics: nTopics,
                max_features: maxFeatures,
                limit: documentLimit
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Analysis failed');
        }

        if (!data.success) {
            throw new Error(data.error || 'Analysis was not successful');
        }

        // Store results and display them
        currentResults = data;
        sessionStorage.setItem('topicAnalysisResults', JSON.stringify(data));
        showResults(data);

    } catch (error) {
        console.error('Analysis error:', error);
        showError(error.message);
    } finally {
        hideLoading();
    }
}

// Perform weekly analysis
async function performWeeklyAnalysis() {
    // Get form values
    const nTopics = parseInt(document.getElementById('nTopics').value);
    const maxFeatures = parseInt(document.getElementById('maxFeatures').value);
    const startYear = parseInt(document.getElementById('startYear').value);
    const startWeek = parseInt(document.getElementById('startWeek').value);

    // Validate inputs
    if (nTopics < 1 || nTopics > 80) {
        showError('Number of topics must be between 1 and 80');
        return;
    }
    
    if (maxFeatures < 10 || maxFeatures > 50000) {
        showError('Max features must be between 10 and 50000');
        return;
    }
    
    if (startWeek < 1 || startWeek > 53) {
        showError('Start week must be between 1 and 53');
        return;
    }
    
    if (startYear < 2020 || startYear > 2030) {
        showError('Start year must be between 2020 and 2030');
        return;
    }

    // Show loading state
    showLoading();
    hideError();
    hideResults();

    try {
        const response = await fetch('/api/analyze-youtube-weekly', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                n_topics: nTopics,
                max_features: maxFeatures,
                start_year: startYear,
                start_week: startWeek
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Weekly analysis failed');
        }

        if (!data.success) {
            throw new Error(data.error || 'Weekly analysis was not successful');
        }

        // Store results and display them
        currentWeeklyResults = data;
        showWeeklyResults(data);

    } catch (error) {
        console.error('Weekly analysis error:', error);
        showError(error.message);
    } finally {
        hideLoading();
    }
}

// Show loading state
function showLoading() {
    hideAllSections();
    loadingSection.style.display = 'block';
    analyzeBtn.disabled = true;
}

// Show error message
function showError(message) {
    hideAllSections();
    document.getElementById('errorMessage').textContent = message;
    errorSection.style.display = 'block';
    analyzeBtn.disabled = false;
}

// Show analysis results
function showResults(data) {
    hideAllSections();
    allDocuments = data.document_assignments || [];
    displayAnalysisResults(data);
    resultsSection.style.display = 'block';
    analyzeBtn.disabled = false;
}

// Show weekly analysis results
function showWeeklyResults(data) {
    hideAllSections();
    displayWeeklyResults(data);
    weeklyResultsSection.style.display = 'block';
    analyzeBtn.disabled = false;
}

// Hide error
function hideError() {
    errorSection.style.display = 'none';
}

// Hide results
function hideResults() {
    resultsSection.style.display = 'none';
}

// Hide weekly results
function hideWeeklyResults() {
    weeklyResultsSection.style.display = 'none';
}

// Hide loading
function hideLoading() {
    loadingSection.style.display = 'none';
}

// Hide all result sections
function hideAllSections() {
    loadingSection.style.display = 'none';
    errorSection.style.display = 'none';
    resultsSection.style.display = 'none';
    weeklyResultsSection.style.display = 'none';
}

// Display analysis results in the UI
function displayAnalysisResults(data) {
    // Display analysis statistics
    displayAnalysisStats(data);
    
    // Display document assignments (videos) first
    displayDocumentAssignments(data.document_assignments);
    
    // Display topic analysis results
    displayTopics(data.topics);
}

function displayAnalysisStats(data) {
    const statsHtml = `
        <div class="row text-center">
            <div class="col-md-3">
                <div class="card bg-primary">
                    <div class="card-body">
                        <h5 class="card-title">${data.n_topics}</h5>
                        <p class="card-text">Topics Found</p>
                    </div>
                </div>
            </div>
            <div class="col-md-3">
                <div class="card bg-info">
                    <div class="card-body">
                        <h5 class="card-title">${data.n_documents}</h5>
                        <p class="card-text">Videos Analyzed</p>
                    </div>
                </div>
            </div>
            <div class="col-md-3">
                <div class="card bg-success">
                    <div class="card-body">
                        <h5 class="card-title">${data.n_features}</h5>
                        <p class="card-text">Features Extracted</p>
                    </div>
                </div>
            </div>
            <div class="col-md-3">
                <div class="card bg-warning">
                    <div class="card-body">
                        <h5 class="card-title">${data.parameters.max_features}</h5>
                        <p class="card-text">Max Features</p>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    document.getElementById('analysisStats').innerHTML = statsHtml;
}

function displayDocumentAssignments(documents) {
    allDocuments = documents;
    currentDocumentPage = 1;
    updateDocumentDisplay();
}

function updateDocumentDisplay() {
    const startIndex = (currentDocumentPage - 1) * documentsPerPage;
    const endIndex = Math.min(startIndex + documentsPerPage, allDocuments.length);
    const currentDocuments = allDocuments.slice(startIndex, endIndex);
    
    let documentsHtml = `
        <div class="table-responsive">
            <table class="table table-striped">
                <thead>
                    <tr>
                        <th style="width: 16.66%;">Video ID</th>
                        <th style="width: 16.66%;">Summary</th>
                        <th style="width: 16.66%;">Topic</th>
                        <th style="width: 16.66%;">Keywords</th>
                        <th style="width: 16.66%;">Confidence</th>
                        <th style="width: 16.66%;">Link</th>
                    </tr>
                </thead>
                <tbody>
    `;
    
    currentDocuments.forEach(doc => {
        const topicKeywords = getTopicKeywords(doc.assigned_topic);
        const topKeywords = topicKeywords.slice(0, 3).join(', ');
        const confidence = (doc.topic_probability * 100).toFixed(1);
        const summaryDisplay = doc.summary && doc.summary.length > 60 
            ? doc.summary.substring(0, 60) + '...' 
            : (doc.summary || 'No summary available');
        
        documentsHtml += `
            <tr>
                <td><code>${doc.video_id}</code></td>
                <td title="${doc.summary || ''}">${summaryDisplay}</td>
                <td><span class="badge bg-primary">Topic ${doc.assigned_topic}</span></td>
                <td><small class="text-muted">${topKeywords}</small></td>
                <td>${confidence}%</td>
                <td>
                    ${doc.url ? `<a href="${doc.url}" target="_blank" class="btn btn-sm btn-outline-primary">
                        <i class="fas fa-external-link-alt"></i>
                    </a>` : ''}
                </td>
            </tr>
        `;
    });
    
    documentsHtml += `
                </tbody>
            </table>
        </div>
    `;
    
    document.getElementById('documentAssignmentsContainer').innerHTML = documentsHtml;
    
    // Update pagination
    updateDocumentPagination();
}

function updateDocumentPagination() {
    const totalPages = Math.ceil(allDocuments.length / documentsPerPage);
    const startIndex = (currentDocumentPage - 1) * documentsPerPage + 1;
    const endIndex = Math.min(currentDocumentPage * documentsPerPage, allDocuments.length);
    
    document.getElementById('documentInfo').textContent = 
        `Showing ${startIndex}-${endIndex} of ${allDocuments.length} videos`;
    
    document.getElementById('prevDocuments').disabled = currentDocumentPage === 1;
    document.getElementById('nextDocuments').disabled = currentDocumentPage === totalPages;
    
    if (totalPages > 1) {
        document.getElementById('documentPagination').style.display = 'flex';
    } else {
        document.getElementById('documentPagination').style.display = 'none';
    }
}

function previousDocumentPage() {
    if (currentDocumentPage > 1) {
        currentDocumentPage--;
        updateDocumentDisplay();
    }
}

function nextDocumentPage() {
    const totalPages = Math.ceil(allDocuments.length / documentsPerPage);
    if (currentDocumentPage < totalPages) {
        currentDocumentPage++;
        updateDocumentDisplay();
    }
}

function showAllDocuments() {
    documentsPerPage = allDocuments.length;
    currentDocumentPage = 1;
    updateDocumentDisplay();
}

function getTopicKeywords(topicId) {
    if (!currentResults || !currentResults.topics) {
        return [];
    }
    
    const topic = currentResults.topics.find(t => t.topic_id === topicId);
    return topic ? topic.top_keywords : [];
}

function displayTopics(topics) {
    let topicsHtml = '';
    
    topics.forEach((topic, index) => {
        const keywordsHtml = topic.keywords.map(kw => 
            `<span class="badge bg-secondary me-1">${kw.word} (${(kw.weight * 100).toFixed(1)}%)</span>`
        ).join('');
        
        const relatedVideosHtml = topic.related_videos ? topic.related_videos.map(video => `
            <div class="col-md-6 mb-2">
                <div class="card card-body p-2">
                    <div class="d-flex justify-content-between align-items-center">
                        <div class="flex-grow-1">
                            <small class="text-muted">Video ${video.video_id}</small>
                            <div class="text-truncate">
                                Confidence: ${(video.probability * 100).toFixed(1)}%
                            </div>
                        </div>
                        ${video.url ? `
                        <a href="${video.url}" target="_blank" class="btn btn-sm btn-outline-primary ms-2">
                            <i class="fas fa-external-link-alt"></i>
                        </a>` : ''}
                    </div>
                </div>
            </div>
        `).join('') : '';
        
        topicsHtml += `
            <div class="card mb-3">
                <div class="card-header">
                    <h6 class="mb-0">
                        <i class="fas fa-tag"></i>
                        Topic ${topic.topic_id}
                        <span class="text-muted">- ${topic.related_videos ? topic.related_videos.length : 0} videos</span>
                    </h6>
                </div>
                <div class="card-body">
                    <div class="mb-3">
                        <h6>Keywords:</h6>
                        ${keywordsHtml}
                    </div>
                    ${topic.related_videos && topic.related_videos.length > 0 ? `
                    <div>
                        <h6>Top Related Videos:</h6>
                        <div class="row">
                            ${relatedVideosHtml}
                        </div>
                    </div>` : ''}
                </div>
            </div>
        `;
    });
    
    document.getElementById('topicsContainer').innerHTML = topicsHtml;
}

// Export results as JSON
function exportResults() {
    if (!currentResults) {
        alert('No results to export');
        return;
    }
    
    const dataStr = JSON.stringify(currentResults, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    
    const link = document.createElement('a');
    link.href = URL.createObjectURL(dataBlob);
    link.download = 'youtube-topic-analysis-results.json';
    link.click();
}

// Display weekly analysis results
function displayWeeklyResults(data) {
    updateCurlCommand();
    displayWeeklyStats(data);
    displayWeeklyContainers(data);
}

// Update curl command with current parameters
function updateCurlCommand() {
    const nTopics = document.getElementById('nTopics').value;
    const maxFeatures = document.getElementById('maxFeatures').value;
    const startWeek = document.getElementById('startWeek').value;
    const startYear = document.getElementById('startYear').value;
    const currentDomain = window.location.origin;
    
    const curlCommand = `curl -X POST ${currentDomain}/api/analyze-youtube-weekly \\
  -H "Content-Type: application/json" \\
  -d '{
    "n_topics": ${nTopics},
    "max_features": ${maxFeatures},
    "start_week": ${startWeek},
    "start_year": ${startYear}
  }'`;
    
    document.getElementById('curlCommand').textContent = curlCommand;
}

// Copy curl command to clipboard
function copyCurlCommand() {
    const curlCommand = document.getElementById('curlCommand').textContent;
    navigator.clipboard.writeText(curlCommand).then(() => {
        // Show temporary success feedback
        const button = event.target.closest('button');
        const originalHtml = button.innerHTML;
        button.innerHTML = '<i class="fas fa-check"></i> Copied!';
        button.classList.add('btn-success');
        button.classList.remove('btn-outline-secondary');
        
        setTimeout(() => {
            button.innerHTML = originalHtml;
            button.classList.remove('btn-success');
            button.classList.add('btn-outline-secondary');
        }, 2000);
    }).catch(err => {
        console.error('Failed to copy: ', err);
        alert('Failed to copy to clipboard');
    });
}

function displayWeeklyStats(data) {
    const statsContainer = document.getElementById('weeklyAnalysisStats');
    
    const summary = data.summary || {};
    
    statsContainer.innerHTML = `
        <div class="row">
            <div class="col-md-3">
                <div class="text-center">
                    <h3 class="text-primary">${summary.total_weeks || 0}</h3>
                    <p class="text-muted">Total Weeks</p>
                </div>
            </div>
            <div class="col-md-3">
                <div class="text-center">
                    <h3 class="text-success">${summary.successful_weeks || 0}</h3>
                    <p class="text-muted">Successful Analyses</p>
                </div>
            </div>
            <div class="col-md-3">
                <div class="text-center">
                    <h3 class="text-info">${summary.analysis_parameters?.n_topics || 0}</h3>
                    <p class="text-muted">Topics per Week</p>
                </div>
            </div>
            <div class="col-md-3">
                <div class="text-center">
                    <h3 class="text-warning">${summary.total_videos || 0}</h3>
                    <p class="text-muted">Total Videos</p>
                </div>
            </div>
        </div>
        <div class="alert alert-info mt-3">
            <i class="fas fa-calendar-week"></i>
            <strong>Analysis Period:</strong> ${summary.week_range || 'Unknown range'}
        </div>
    `;
}

function displayWeeklyContainers(data) {
    const container = document.getElementById('weeklyContainer');
    const weeklyResults = data.weekly_results || {};
    
    if (Object.keys(weeklyResults).length === 0) {
        container.innerHTML = `
            <div class="alert alert-warning">
                <i class="fas fa-exclamation-triangle"></i>
                No weekly data found for the specified period.
            </div>
        `;
        return;
    }
    
    let html = '';
    
    // Sort weeks chronologically
    const sortedWeeks = Object.keys(weeklyResults).sort();
    
    sortedWeeks.forEach(weekKey => {
        const weekData = weeklyResults[weekKey];
        
        html += `
            <div class="card mb-4">
                <div class="card-header">
                    <h5 class="card-title mb-0">
                        <i class="fas fa-calendar-week"></i>
                        Week ${weekKey}
                        <span class="badge ${weekData.success ? 'bg-success' : 'bg-danger'} ms-2">
                            ${weekData.success ? 'Analyzed' : 'Failed'}
                        </span>
                    </h5>
                </div>
                <div class="card-body">
        `;
        
        if (weekData.success) {
            html += `
                <div class="row mb-3">
                    <div class="col-md-4">
                        <small class="text-muted">Videos Analyzed:</small>
                        <h6>${weekData.video_count || 0}</h6>
                    </div>
                    <div class="col-md-4">
                        <small class="text-muted">Topics Found:</small>
                        <h6>${weekData.topics_analyzed || 0}</h6>
                    </div>
                    <div class="col-md-4">
                        <small class="text-muted">Week Info:</small>
                        <h6>${weekData.week_info || weekKey}</h6>
                    </div>
                </div>
            `;
            
            // Display topics for this week
            if (weekData.topics && weekData.topics.length > 0) {
                html += '<h6>Weekly Topics:</h6>';
                html += '<div class="row">';
                
                weekData.topics.forEach((topic, index) => {
                    const topKeywords = topic.top_keywords || [];
                    const keywordString = topKeywords.slice(0, 5).join(', ');
                    
                    html += `
                        <div class="col-md-6 mb-3">
                            <div class="card border-light">
                                <div class="card-body p-3">
                                    <h6 class="card-title">Topic ${topic.topic_id || index + 1}</h6>
                                    <p class="card-text small text-muted">${keywordString}</p>
                                    <small class="text-success">
                                        ${topic.related_videos ? topic.related_videos.length : 0} videos
                                    </small>
                                </div>
                            </div>
                        </div>
                    `;
                });
                
                html += '</div>';
            }
        } else {
            html += `
                <div class="alert alert-warning">
                    <i class="fas fa-exclamation-triangle"></i>
                    <strong>Analysis Failed:</strong> ${weekData.message || 'Unknown error'}
                    <br>
                    <small>Videos available: ${weekData.video_count || 0}</small>
                </div>
            `;
        }
        
        html += `
                </div>
            </div>
        `;
    });
    
    container.innerHTML = html;
}

// Export weekly results
function exportWeeklyResults() {
    if (!currentWeeklyResults) {
        alert('No weekly results to export');
        return;
    }
    
    const dataStr = JSON.stringify(currentWeeklyResults, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = `weekly-youtube-analysis-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

// Clear all cache
async function clearCache() {
    const clearBtn = document.getElementById('clearCacheBtn');
    
    // Show loading state
    clearBtn.disabled = true;
    clearBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Clearing...';
    
    try {
        const response = await fetch('/api/clear-cache', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            }
        });
        
        const data = await response.json();
        
        if (response.ok && data.success) {
            showError(`Cache cleared successfully! Removed ${data.total_files_removed} cached files.`, 'success');
            console.log('Cache cleared:', data.cleared_directories);
        } else {
            throw new Error(data.error || 'Failed to clear cache');
        }
        
    } catch (error) {
        console.error('Cache clearing error:', error);
        showError(`Failed to clear cache: ${error.message}`);
    } finally {
        // Restore button state
        clearBtn.disabled = false;
        clearBtn.innerHTML = '<i class="fas fa-broom"></i> Clear Cache';
    }
}

// Analyze Week 34 Only
async function analyzeWeek34Only() {
    const week34Btn = document.getElementById('analyzeWeek34Btn');
    
    // Get form values
    const nTopics = parseInt(document.getElementById('nTopics').value);
    const maxFeatures = parseInt(document.getElementById('maxFeatures').value);
    
    // Validate inputs
    if (nTopics < 1 || nTopics > 80) {
        showError('Number of topics must be between 1 and 80');
        return;
    }
    
    if (maxFeatures < 10 || maxFeatures > 50000) {
        showError('Max features must be between 10 and 50000');
        return;
    }
    
    // Show loading state
    week34Btn.disabled = true;
    week34Btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Analyzing W34...';
    hideError();
    hideResults();
    showLoading();
    
    try {
        const response = await fetch('/api/analyze-week34-only', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                n_topics: nTopics,
                max_features: maxFeatures
            })
        });
        
        const data = await response.json();
        
        if (!response.ok) {
            throw new Error(data.error || 'Week 34 analysis failed');
        }
        
        if (!data.success) {
            throw new Error(data.error || 'Week 34 analysis was not successful');
        }
        
        // Store results and display them as weekly results
        currentWeeklyResults = {
            success: true,
            weekly_results: {
                '2025-W34': data.week_result
            },
            summary: {
                total_weeks: 1,
                successful_weeks: 1,
                total_videos: data.week_result.video_count,
                week_range: '2025-W34 only'
            }
        };
        showWeeklyResults(currentWeeklyResults);
        
    } catch (error) {
        console.error('Week 34 analysis error:', error);
        showError(`Week 34 analysis failed: ${error.message}`);
    } finally {
        // Restore button state
        week34Btn.disabled = false;
        week34Btn.innerHTML = '<i class="fas fa-rocket"></i> Analyze Week 34 Only';
        hideLoading();
    }
}

// Export Context function - navigates to Context Manager page
function exportContext(topicId, weekKey) {
    console.log(`Export Context called for Topic ${topicId}, Week ${weekKey}`);
    
    // Navigate to context manager page with topic and week parameters
    window.location.href = `/context?topic_id=${topicId}&week_key=${encodeURIComponent(weekKey)}`;
}

// Export Article Ideas function - navigates to Article Ideas page
function exportArticleIdeas(topicId, weekKey) {
    console.log(`Generate Article Ideas called for Topic ${topicId}, Week ${weekKey}`);
    
    // Navigate to article ideas page with topic and week parameters
    window.location.href = `/article-ideas?topic_id=${topicId}&week_key=${encodeURIComponent(weekKey)}`;
}

// View Current Week Topics
async function viewCurrentWeek() {
    try {
        const viewBtn = document.getElementById('viewCurrentWeekBtn');
        viewBtn.disabled = true;
        viewBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Loading...';
        
        showLoading();
        hideResults();
        hideWeeklyResults();
        hideCurrentWeek();
        hideError();
        
        // Get configuration values
        const nTopics = parseInt(document.getElementById('nTopics').value);
        const maxFeatures = parseInt(document.getElementById('maxFeatures').value);
        
        const response = await fetch('/api/analyze-current-week', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                n_topics: nTopics,
                max_features: maxFeatures
            })
        });
        
        const data = await response.json();
        
        if (!response.ok) {
            throw new Error(data.error || 'Failed to analyze current week');
        }
        
        if (!data.success) {
            throw new Error(data.error || 'Current week analysis was not successful');
        }
        
        showCurrentWeekResults(data);
        
    } catch (error) {
        console.error('Current week analysis error:', error);
        showError(`Current week analysis failed: ${error.message}`);
    } finally {
        const viewBtn = document.getElementById('viewCurrentWeekBtn');
        viewBtn.disabled = false;
        viewBtn.innerHTML = '<i class="fas fa-calendar-day"></i> View Current Week';
        hideLoading();
    }
}

function showCurrentWeekResults(data) {
    const currentWeekSection = document.getElementById('currentWeekSection');
    const statsDiv = document.getElementById('currentWeekStats');
    const topicsDiv = document.getElementById('currentWeekTopics');
    
    // Display stats
    statsDiv.innerHTML = `
        <div class="alert alert-info">
            <strong><i class="fas fa-info-circle"></i> ${data.week_key}</strong> - 
            ${data.video_count} videos analyzed, 
            ${data.topics.length} topics discovered
            <span class="badge bg-warning text-dark ms-2">Live Analysis - Not Cached</span>
        </div>
    `;
    
    // Display topics
    const topicsHtml = data.topics.map((topic, idx) => {
        const keywordsHtml = topic.keywords.slice(0, 10).map(kw => 
            `<span class="badge bg-secondary me-1">${typeof kw === 'object' ? kw.word : kw}</span>`
        ).join('');
        
        return `
            <div class="card mb-3 bg-dark">
                <div class="card-body">
                    <h6 class="text-warning mb-2">
                        <i class="fas fa-hashtag"></i> Topic ${topic.topic_id || idx}
                    </h6>
                    <div class="mb-2">
                        <strong>Keywords:</strong><br>
                        ${keywordsHtml}
                    </div>
                    ${topic.related_videos && topic.related_videos.length > 0 ? `
                        <div class="mt-2">
                            <strong>Videos (${topic.related_videos.length}):</strong>
                            <div class="small text-muted">Top videos assigned to this topic</div>
                        </div>
                    ` : ''}
                </div>
            </div>
        `;
    }).join('');
    
    topicsDiv.innerHTML = topicsHtml || '<p class="text-muted">No topics found</p>';
    currentWeekSection.style.display = 'block';
}

function hideCurrentWeek() {
    const currentWeekSection = document.getElementById('currentWeekSection');
    if (currentWeekSection) {
        currentWeekSection.style.display = 'none';
    }
}
