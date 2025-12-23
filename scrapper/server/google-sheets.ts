import { google } from 'googleapis';
import type { IStorage } from './storage';

export interface GoogleSheetsConfig {
  spreadsheetId: string;
  credentials: any; // Google service account credentials
}

export interface TrustSourceRow {
  platform: string;
  name?: string;
  url?: string;
  searchTerms?: string;
  topic?: string;
}

export class GoogleSheetsService {
  private sheets;
  private spreadsheetId: string;

  constructor(config: GoogleSheetsConfig) {
    const auth = new google.auth.GoogleAuth({
      credentials: config.credentials,
      scopes: ['https://www.googleapis.com/auth/spreadsheets'],
    });

    this.sheets = google.sheets({ version: 'v4', auth });
    this.spreadsheetId = config.spreadsheetId;
  }

  async readTrustSources(sheetName: string = 'Trust Sources'): Promise<TrustSourceRow[]> {
    try {
      const response = await this.sheets.spreadsheets.values.get({
        spreadsheetId: this.spreadsheetId,
        range: `${sheetName}!A2:D`, // Read columns A-D
      });

      const rows = response.data.values || [];
      return rows.map(row => ({
        platform: row[0]?.toLowerCase() || '',
        name: row[1] || '',
        url: row[2] || '',
        searchTerms: '', // Column D removed
        topic: row[3] || '',
      }));
    } catch (error: any) {
      // Log sanitized error without sensitive details
      console.error('Error reading from Google Sheets');
      throw new Error('Failed to read from Google Sheets');
    }
  }

  async syncToDatabase(storage: IStorage): Promise<{
    success: boolean;
    added: number;
    updated: number;
    errors: string[];
  }> {
    const trustSources = await this.readTrustSources();
    let added = 0;
    let updated = 0;
    const errors: string[] = [];

    for (const source of trustSources) {
      try {
        switch (source.platform) {
          case 'linkedin':
            if (source.name && source.url) {
              // Check if already exists
              const existing = await storage.getLinkedInConfig();
              const exists = existing.some(c => c.name === source.name);
              
              if (exists) {
                await storage.updateLinkedInConfig(source.name, {
                  url: source.url,
                  topic: source.topic,
                });
                updated++;
              } else {
                await storage.createLinkedInConfig({
                  name: source.name,
                  url: source.url,
                  topic: source.topic,
                });
                added++;
              }
            }
            break;

          case 'twitter':
          case 'tweets':
            if (source.url) {
              const tweeterUrl = source.url;
              // Check if already exists
              const existing = await storage.getTweetsConfig();
              const exists = existing.some(c => c.tweeterUrl === tweeterUrl);
              
              if (exists) {
                await storage.updateTweetsConfig(tweeterUrl, {
                  name: source.name,
                  topic: source.topic,
                });
                updated++;
              } else {
                await storage.createTweetsConfig({
                  tweeterUrl,
                  name: source.name,
                  topic: source.topic,
                });
                added++;
              }
            }
            break;

          case 'youtube':
            // For YouTube: column B is author (name), column C is searchTerms
            const youtubeSearchTerms = source.url || source.searchTerms;
            const youtubeAuthor = source.name;
            if (youtubeSearchTerms) {
              // Check if already exists based on searchTerms
              const existing = await storage.getYouTubeConfig();
              const exists = existing.some(c => c.searchTerms === youtubeSearchTerms);
              
              if (exists) {
                await storage.updateYouTubeConfig(youtubeSearchTerms, {
                  author: youtubeAuthor,
                  topic: source.topic,
                });
                updated++;
              } else {
                await storage.createYouTubeConfig({
                  searchTerms: youtubeSearchTerms,
                  topic: source.topic,
                  author: youtubeAuthor,
                  retrieve: true,
                });
                added++;
              }
            }
            break;

          case 'tiktok':
            // For TikTok, column C contains searchTerms (not URL)
            const tiktokSearchTerms = source.url || source.searchTerms;
            if (tiktokSearchTerms) {
              // Check if already exists
              const existing = await storage.getTikTokConfig();
              const exists = existing.some(c => c.searchTerms === tiktokSearchTerms);
              
              if (exists) {
                await storage.updateTikTokConfig(tiktokSearchTerms, {
                  name: source.name,
                  topic: source.topic,
                });
                updated++;
              } else {
                await storage.createTikTokConfig({
                  searchTerms: tiktokSearchTerms,
                  name: source.name,
                  topic: source.topic,
                });
                added++;
              }
            }
            break;

          case 'podcast':
          case 'podcasts':
            if (source.name && source.url) {
              // Check if already exists
              const existing = await storage.getPodcastsConfig();
              const exists = existing.some(c => c.name === source.name);
              
              if (exists) {
                await storage.updatePodcastsConfig(source.name, {
                  url: source.url,
                  topic: source.topic,
                });
                updated++;
              } else {
                await storage.createPodcastsConfig({
                  name: source.name,
                  url: source.url,
                  topic: source.topic,
                });
                added++;
              }
            }
            break;

          default:
            errors.push(`Unknown platform: ${source.platform}`);
        }
      } catch (error: any) {
        // Sanitize error message to not leak sensitive information
        const sanitizedMessage = error.message?.includes('duplicate') 
          ? 'Duplicate entry detected' 
          : 'Failed to process entry';
        const errorMsg = `Error with ${source.platform} source (${source.name || source.url || source.searchTerms}): ${sanitizedMessage}`;
        console.error('Sync error:', errorMsg, 'Original error:', error.message);
        errors.push(errorMsg);
      }
    }

    return {
      success: errors.length === 0,
      added,
      updated,
      errors,
    };
  }

  async exportFromDatabase(storage: IStorage, sheetName: string = 'Trust Sources'): Promise<void> {
    try {
      // First, ensure the sheet exists
      await this.ensureSheetExists(sheetName);

      const rows: any[] = [
        ['Platform', 'Name', 'URL', 'Topic'], // Headers (4 columns)
      ];

      // Get all trust sources from database
      const linkedinConfigs = await storage.getLinkedInConfig();
      for (const config of linkedinConfigs) {
        rows.push(['linkedin', config.name, config.url, config.topic || '']);
      }

      const tweetsConfigs = await storage.getTweetsConfig();
      for (const config of tweetsConfigs) {
        rows.push(['twitter', config.name || '', config.tweeterUrl, config.topic || '']);
      }

      const youtubeConfigs = await storage.getYouTubeConfig();
      for (const config of youtubeConfigs) {
        // For YouTube: author in column B (name), searchTerms in column C
        rows.push(['youtube', config.author || '', config.searchTerms || '', config.topic || '']);
      }

      const tiktokConfigs = await storage.getTikTokConfig();
      for (const config of tiktokConfigs) {
        // For TikTok, searchTerms goes in column C (URL column)
        rows.push(['tiktok', config.name || '', config.searchTerms || '', config.topic || '']);
      }

      const podcastConfigs = await storage.getPodcastsConfig();
      for (const config of podcastConfigs) {
        rows.push(['podcast', config.name, config.url, config.topic || '']);
      }

      // Clear existing data and write new data
      await this.sheets.spreadsheets.values.clear({
        spreadsheetId: this.spreadsheetId,
        range: `${sheetName}!A2:Z`,
      });

      await this.sheets.spreadsheets.values.update({
        spreadsheetId: this.spreadsheetId,
        range: `${sheetName}!A1`,
        valueInputOption: 'RAW',
        requestBody: {
          values: rows,
        },
      });
    } catch (error: any) {
      // Log sanitized error without sensitive details
      console.error('Error writing to Google Sheets');
      throw new Error('Failed to export to Google Sheets');
    }
  }

  async createTemplateSheet(sheetName: string = 'Trust Sources'): Promise<void> {
    try {
      // First, ensure the sheet exists
      await this.ensureSheetExists(sheetName);

      const headers = [
        ['Platform', 'Name', 'URL', 'Topic'],
        ['linkedin', 'Example LinkedIn Profile', 'https://linkedin.com/in/example', 'Technology'],
        ['twitter', 'Example Twitter Account', 'https://twitter.com/example', 'News'],
        ['youtube', 'Example Channel', 'AI tutorials', 'Education'],
        ['tiktok', 'Example TikTok Creator', 'fitness', 'Health'],
        ['podcast', 'Example Podcast', 'https://example.com/podcast', 'Business'],
      ];

      await this.sheets.spreadsheets.values.update({
        spreadsheetId: this.spreadsheetId,
        range: `${sheetName}!A1`,
        valueInputOption: 'RAW',
        requestBody: {
          values: headers,
        },
      });
    } catch (error: any) {
      // Log error details for debugging
      console.error('Error creating template sheet:', error.message);
      if (error.code) console.error('Error code:', error.code);
      if (error.errors) console.error('Error details:', JSON.stringify(error.errors, null, 2));
      throw new Error('Failed to create template sheet');
    }
  }

  private async ensureSheetExists(sheetName: string): Promise<void> {
    try {
      // Get spreadsheet metadata to check if sheet exists
      const spreadsheet = await this.sheets.spreadsheets.get({
        spreadsheetId: this.spreadsheetId,
      });

      const sheetExists = spreadsheet.data.sheets?.some(
        (sheet) => sheet.properties?.title === sheetName
      );

      if (!sheetExists) {
        // Create the sheet
        await this.sheets.spreadsheets.batchUpdate({
          spreadsheetId: this.spreadsheetId,
          requestBody: {
            requests: [
              {
                addSheet: {
                  properties: {
                    title: sheetName,
                  },
                },
              },
            ],
          },
        });
      }
    } catch (error: any) {
      console.error('Error ensuring sheet exists:', error.message);
      throw error;
    }
  }
}
