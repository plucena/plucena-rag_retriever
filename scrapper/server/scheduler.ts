import { storage } from "./storage";
import axios from "axios";

// Track scheduler state
let schedulerInterval: NodeJS.Timeout | null = null;
let isSchedulerRunning = false;

// Check if current time matches a schedule
function shouldRunSchedule(schedule: {
  weekday: number | null;
  hour: number;
  minute: number;
  lastRun: Date | null;
}): boolean {
  const now = new Date();
  const currentWeekday = now.getDay(); // 0-6 for Sunday-Saturday

  // Check if weekday matches (if specified)
  const weekdayMatches = schedule.weekday === null || schedule.weekday === currentWeekday;
  if (!weekdayMatches) {
    return false;
  }

  // Create scheduled time for today
  const scheduledTime = new Date(now);
  scheduledTime.setHours(schedule.hour, schedule.minute, 0, 0);

  // If lastRun is null, check if scheduled time has passed
  if (!schedule.lastRun) {
    return now >= scheduledTime;
  }

  // Check if scheduled time has passed since last run
  const lastRunTime = new Date(schedule.lastRun);
  
  // Has scheduled time passed since last run?
  const hasScheduledTimePassed = now >= scheduledTime && scheduledTime > lastRunTime;
  
  return hasScheduledTimePassed;
}

// Execute a scheduled job
async function executeScheduledJob(jobType: string, scheduleId: number): Promise<void> {
  console.log(`[Scheduler] Executing scheduled job: ${jobType} (schedule ID: ${scheduleId})`);

  // Update lastRun timestamp BEFORE executing to prevent retriggers on crash
  await storage.updateScheduleLastRun(scheduleId);
  console.log(`[Scheduler] Updated lastRun for schedule ID: ${scheduleId}`);

  try {
    if (jobType === 'tweets') {
      // Trigger tweets import via HTTP request to local server
      const response = await axios.post('http://localhost:5000/api/tweets/import', {}, {
        headers: { 'Content-Type': 'application/json' }
      });
      console.log(`[Scheduler] Tweets import triggered successfully:`, response.data);
    } else if (jobType === 'podcasts') {
      // Trigger podcasts import via HTTP request to local server
      const response = await axios.post('http://localhost:5000/api/podcasts/import', {}, {
        headers: { 'Content-Type': 'application/json' }
      });
      console.log(`[Scheduler] Podcasts import triggered successfully:`, response.data);
    } else if (jobType === 'youtube') {
      // Trigger youtube import via HTTP request to local server
      const response = await axios.post('http://localhost:5000/api/youtube/import', {}, {
        headers: { 'Content-Type': 'application/json' }
      });
      console.log(`[Scheduler] YouTube import triggered successfully:`, response.data);
    } else if (jobType === 'tiktok') {
      // Trigger tiktok import via HTTP request to local server
      const response = await axios.post('http://localhost:5000/api/tiktok/import', {}, {
        headers: { 'Content-Type': 'application/json' }
      });
      console.log(`[Scheduler] TikTok import triggered successfully:`, response.data);
    } else if (jobType === 'tiktok-transcriptions') {
      // Trigger tiktok transcriptions import via HTTP request to local server
      const response = await axios.post('http://localhost:5000/api/tiktok/transcriptions/import', {}, {
        headers: { 'Content-Type': 'application/json' }
      });
      console.log(`[Scheduler] TikTok transcriptions import triggered successfully:`, response.data);
    } else if (jobType === 'youtube-transcriptions') {
      // Trigger youtube transcriptions import via HTTP request to local server
      const response = await axios.post('http://localhost:5000/api/youtube/transcriptions/import', {}, {
        headers: { 'Content-Type': 'application/json' }
      });
      console.log(`[Scheduler] YouTube transcriptions import triggered successfully:`, response.data);
    }
    // Add more job types here as needed
    else {
      console.log(`[Scheduler] Unknown job type: ${jobType}`);
      return;
    }
  } catch (error: any) {
    console.error(`[Scheduler] Error executing scheduled job ${jobType}:`, error.message);
  }
}

// Main scheduler check function
async function checkSchedules(): Promise<void> {
  if (isSchedulerRunning) {
    console.log('[Scheduler] Already running, skipping this cycle');
    return;
  }

  isSchedulerRunning = true;

  try {
    // Get all enabled schedules
    const schedules = await storage.getScheduleConfigs();
    const enabledSchedules = schedules.filter(s => s.enabled);

    if (enabledSchedules.length === 0) {
      console.log('[Scheduler] No enabled schedules found');
      isSchedulerRunning = false;
      return;
    }

    console.log(`[Scheduler] Checking ${enabledSchedules.length} enabled schedules`);

    // Check each schedule
    for (const schedule of enabledSchedules) {
      if (shouldRunSchedule(schedule)) {
        console.log(`[Scheduler] Schedule ${schedule.id} (${schedule.jobType}) should run now`);
        await executeScheduledJob(schedule.jobType, schedule.id);
      }
    }
  } catch (error: any) {
    console.error('[Scheduler] Error checking schedules:', error.message);
  } finally {
    isSchedulerRunning = false;
  }
}

// Start the scheduler
export function startScheduler(): void {
  if (schedulerInterval) {
    console.log('[Scheduler] Scheduler already running');
    return;
  }

  console.log('[Scheduler] Starting scheduler - will check every 5 minutes');

  // Run every 5 minutes (don't run immediately on startup)
  schedulerInterval = setInterval(() => {
    checkSchedules();
  }, 5 * 60 * 1000); // 5 minutes in milliseconds
}

// Stop the scheduler
export function stopScheduler(): void {
  if (schedulerInterval) {
    clearInterval(schedulerInterval);
    schedulerInterval = null;
    console.log('[Scheduler] Scheduler stopped');
  }
}

// Export check schedules for manual triggering
export { checkSchedules };
