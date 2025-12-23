import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

export function usePreloader() {
  const queryClient = useQueryClient();

  const prefetchTrendingData = useCallback(async () => {
    try {
      console.log('🚀 Starting optimized background preload...');
      
      // Available weeks to prefetch
      const weeks = [
        { year: 2025, week: 36, value: '2025-36' },
        { year: 2025, week: 35, value: '2025-35' },
        { year: 2025, week: 34, value: '2025-34' }
      ];

      // Collect all prefetch promises for parallel execution
      const prefetchPromises = [];

      for (const { year, week, value } of weeks) {
        console.log(`📊 Queueing prefetch for ${value}...`);

        // 1. YouTube trending analysis (weekly)
        prefetchPromises.push(
          queryClient.prefetchQuery({
            queryKey: ['/api/youtube-trending-analysis-weekly', 'youtube-transcriptions', value],
            queryFn: async () => {
              const response = await fetch('/proxy/youtube-trending-analysis-weekly', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  n_topics: 40,
                  max_features: 10000,
                  start_week: week,
                  start_year: year
                })
              });
              
              if (!response.ok) {
                throw new Error(`YouTube API failed: ${response.status}`);
              }
              
              const data = await response.json();
              
              // Extract topics from weekly_results structure
              let topics = null;
              let weekInfo = null;
              
              if (data.weekly_results) {
                const weekKey = `${year}-W${week}`;
                if (data.weekly_results[weekKey]) {
                  const weekData = data.weekly_results[weekKey];
                  if (weekData.topics) {
                    topics = weekData.topics;
                    weekInfo = weekData.week_info || weekKey;
                  }
                } else {
                  // Fallback: use first available week
                  const availableWeeks = Object.keys(data.weekly_results);
                  if (availableWeeks.length > 0) {
                    const firstWeek = availableWeeks[0];
                    const weekData = data.weekly_results[firstWeek];
                    if (weekData && weekData.topics) {
                      topics = weekData.topics;
                      weekInfo = weekData.week_info || firstWeek;
                    }
                  }
                }
              }
              
              return {
                topics: topics || [],
                week_info: weekInfo,
                success: data.success,
                originalData: data
              };
            },
            staleTime: 24 * 60 * 60 * 1000, // 24 hours cache
          }).catch(error => {
            console.warn(`YouTube prefetch failed for ${value}:`, error);
          })
        );

        // 2. Twitter trending analysis (weekly)
        prefetchPromises.push(
          queryClient.prefetchQuery({
            queryKey: ['/api/tweets-trending-analysis-weekly', 'tweets', value],
            queryFn: async () => {
              const response = await fetch('/proxy/tweets-trending-analysis-weekly', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  n_topics: 40,
                  max_features: 10000,
                  start_week: week,
                  start_year: year
                })
              });
              
              if (!response.ok) {
                throw new Error(`Twitter API failed: ${response.status}`);
              }
              
              const data = await response.json();
              
              // Extract topics from weekly_results structure
              let topics = null;
              let weekInfo = null;
              
              if (data.weekly_results) {
                const weekKey = `${year}-W${week}`;
                if (data.weekly_results[weekKey]) {
                  const weekData = data.weekly_results[weekKey];
                  if (weekData.topics) {
                    topics = weekData.topics;
                    weekInfo = weekData.week_info || weekKey;
                  }
                } else {
                  // Fallback: use first available week
                  const availableWeeks = Object.keys(data.weekly_results);
                  if (availableWeeks.length > 0) {
                    const firstWeek = availableWeeks[0];
                    const weekData = data.weekly_results[firstWeek];
                    if (weekData && weekData.topics) {
                      topics = weekData.topics;
                      weekInfo = weekData.week_info || firstWeek;
                    }
                  }
                }
              }
              
              return {
                topics: topics || [],
                week_info: weekInfo,
                success: data.success,
                originalData: data
              };
            },
            staleTime: 24 * 60 * 60 * 1000, // 24 hours cache
          }).catch(error => {
            console.warn(`Twitter prefetch failed for ${value}:`, error);
          })
        );

        // 3. TikTok trending analysis (weekly)
        prefetchPromises.push(
          queryClient.prefetchQuery({
            queryKey: ['/api/tiktok-trending-analysis-weekly', 'tiktok-transcriptions', value],
            queryFn: async () => {
              const response = await fetch('/proxy/tiktok-trending-analysis-weekly', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  n_topics: 40,
                  max_features: 5000,
                  start_week: week,
                  start_year: year
                })
              });
              
              if (!response.ok) {
                throw new Error(`TikTok API failed: ${response.status}`);
              }
              
              const data = await response.json();
              
              // Extract topics from weekly_results structure
              let topics = null;
              let weekInfo = null;
              
              if (data.weekly_results) {
                const weekKey = `${year}-W${week}`;
                if (data.weekly_results[weekKey]) {
                  const weekData = data.weekly_results[weekKey];
                  if (weekData.topics) {
                    topics = weekData.topics;
                    weekInfo = weekData.week_info || weekKey;
                  }
                } else {
                  // Fallback: use first available week
                  const availableWeeks = Object.keys(data.weekly_results);
                  if (availableWeeks.length > 0) {
                    const firstWeek = availableWeeks[0];
                    const weekData = data.weekly_results[firstWeek];
                    if (weekData && weekData.topics) {
                      topics = weekData.topics;
                      weekInfo = weekData.week_info || firstWeek;
                    }
                  }
                }
              }
              
              return {
                topics: topics || [],
                week_info: weekInfo,
                success: data.success,
                originalData: data
              };
            },
            staleTime: 24 * 60 * 60 * 1000, // 24 hours cache
          }).catch(error => {
            console.warn(`TikTok prefetch failed for ${value}:`, error);
          })
        );

        // 4. Podcasts trending analysis (weekly) - testing if API is fixed
        prefetchPromises.push(
          queryClient.prefetchQuery({
            queryKey: ['/api/podcasts-trending-analysis-weekly', 'podcasts', value],
            queryFn: async () => {
              const response = await fetch('/proxy/podcasts-trending-analysis-weekly', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  n_topics: 40,
                  max_features: 10000,
                  start_week: week,
                  start_year: year
                })
              });
              
              if (!response.ok) {
                throw new Error(`Podcasts API failed: ${response.status}`);
              }
              
              const data = await response.json();
              
              // Extract topics from weekly_results structure
              let topics = null;
              let weekInfo = null;
              
              if (data.weekly_results) {
                const weekKey = `${year}-W${week}`;
                if (data.weekly_results[weekKey]) {
                  const weekData = data.weekly_results[weekKey];
                  if (weekData.topics) {
                    topics = weekData.topics;
                    weekInfo = weekData.week_info || weekKey;
                  }
                } else {
                  // Fallback: use first available week
                  const availableWeeks = Object.keys(data.weekly_results);
                  if (availableWeeks.length > 0) {
                    const firstWeek = availableWeeks[0];
                    const weekData = data.weekly_results[firstWeek];
                    if (weekData && weekData.topics) {
                      topics = weekData.topics;
                      weekInfo = weekData.week_info || firstWeek;
                    }
                  }
                }
              }
              
              return {
                topics: topics || [],
                week_info: weekInfo,
                success: data.success,
                originalData: data
              };
            },
            staleTime: 24 * 60 * 60 * 1000, // 24 hours cache
          }).catch(error => {
            console.warn(`Podcasts prefetch failed for ${value}:`, error);
          })
        );
      }

      // Execute all prefetch operations in parallel
      console.log(`⚡ Running ${prefetchPromises.length} prefetch operations in parallel...`);
      const results = await Promise.allSettled(prefetchPromises);
      
      const successful = results.filter(r => r.status === 'fulfilled').length;
      const failed = results.filter(r => r.status === 'rejected').length;
      
      console.log(`✅ Preload completed: ${successful} successful, ${failed} failed`);
    } catch (error) {
      console.error('❌ Background preload failed:', error);
      // Don't throw - let the app continue working
    }
  }, [queryClient]);

  return { prefetchTrendingData };
}