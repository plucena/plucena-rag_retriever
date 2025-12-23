import os
import json
import logging
from google.oauth2 import service_account
from googleapiclient.discovery import build
from models import ContentIdeas

class GoogleSheetsService:
    def __init__(self):
        credentials_json = os.environ.get('GOOGLE_DOCS_CREDENTIALS')
        if not credentials_json:
            raise ValueError("GOOGLE_DOCS_CREDENTIALS not found in environment")
        
        credentials_dict = json.loads(credentials_json)
        credentials = service_account.Credentials.from_service_account_info(
            credentials_dict,
            scopes=['https://www.googleapis.com/auth/spreadsheets']
        )
        
        self.service = build('sheets', 'v4', credentials=credentials)
        self.spreadsheet_id = os.environ.get('GOOGLE_SHEETS_SPREADSHEET_ID')
        self.service_account_email = credentials_dict.get('client_email')
        
        logging.info(f"Google Sheets Service initialized")
        logging.info(f"Service Account Email: {self.service_account_email}")
        logging.info(f"Target Spreadsheet ID: {self.spreadsheet_id}")
        logging.info(f"⚠️  Make sure {self.service_account_email} has EDIT access to the spreadsheet!")
        
        if not self.spreadsheet_id:
            raise ValueError("GOOGLE_SHEETS_SPREADSHEET_ID not found in environment")
    
    def ensure_sheet_exists(self, sheet_name='Content Ideas'):
        """Ensure the sheet exists, create it if it doesn't"""
        try:
            spreadsheet = self.service.spreadsheets().get(
                spreadsheetId=self.spreadsheet_id
            ).execute()
            
            sheet_exists = any(
                sheet['properties']['title'] == sheet_name 
                for sheet in spreadsheet.get('sheets', [])
            )
            
            if not sheet_exists:
                self.service.spreadsheets().batchUpdate(
                    spreadsheetId=self.spreadsheet_id,
                    body={
                        'requests': [{
                            'addSheet': {
                                'properties': {'title': sheet_name}
                            }
                        }]
                    }
                ).execute()
                logging.info(f"Created new sheet: {sheet_name}")
        except Exception as e:
            logging.error(f"Error ensuring sheet exists: {str(e)}")
            raise
    
    def export_content_ideas(self, ideas, sheet_name='Content Ideas'):
        """Export content ideas to Google Sheets"""
        try:
            logging.info(f"=== Starting Google Sheets Export ===")
            logging.info(f"Spreadsheet ID: {self.spreadsheet_id}")
            logging.info(f"Sheet Name: {sheet_name}")
            logging.info(f"Number of ideas to export: {len(ideas)}")
            
            # Ensure sheet exists
            self.ensure_sheet_exists(sheet_name)
            
            # Prepare data rows
            rows = [
                ['ID', 'Title', 'Hook', 'Description', 'Short Form Video Ideas', 
                 'Generate Long Form', 'Generated Date', 'Topic', 'Week', 'Google Docs']
            ]
            
            for idea in ideas:
                row_data = [
                    str(idea.ideaid),
                    idea.title or '',
                    idea.hook or '',
                    idea.description or '',
                    idea.shortformvideoideas or '',
                    'Yes' if idea.generateideaintolongform else 'No',
                    idea.generateddate.strftime('%Y-%m-%d %H:%M:%S') if idea.generateddate else '',
                    idea.topic or '',
                    idea.week or '',
                    idea.googledocs or ''
                ]
                rows.append(row_data)
                logging.debug(f"Added row for idea {idea.ideaid}: {idea.title[:50]}...")
            
            logging.info(f"Prepared {len(rows)} rows (including header)")
            logging.info(f"Sample data - First idea: {rows[1] if len(rows) > 1 else 'No data'}")
            
            # Clear existing data
            logging.info(f"Clearing range: {sheet_name}!A2:Z")
            clear_response = self.service.spreadsheets().values().clear(
                spreadsheetId=self.spreadsheet_id,
                range=f"{sheet_name}!A2:Z"
            ).execute()
            logging.info(f"Clear response: {clear_response}")
            
            # Write new data
            logging.info(f"Writing data to range: {sheet_name}!A1")
            update_response = self.service.spreadsheets().values().update(
                spreadsheetId=self.spreadsheet_id,
                range=f"{sheet_name}!A1",
                valueInputOption='RAW',
                body={'values': rows}
            ).execute()
            logging.info(f"Update response: updatedCells={update_response.get('updatedCells')}, updatedRows={update_response.get('updatedRows')}")
            
            logging.info(f"✓ Successfully exported {len(ideas)} content ideas to Google Sheets")
            logging.info(f"View your data at: https://docs.google.com/spreadsheets/d/{self.spreadsheet_id}/edit#gid=0")
            
            return {
                'success': True,
                'exported': len(ideas),
                'message': f'Successfully exported {len(ideas)} ideas to Google Sheets',
                'spreadsheet_url': f'https://docs.google.com/spreadsheets/d/{self.spreadsheet_id}/edit'
            }
        except Exception as e:
            error_msg = str(e)
            logging.error(f"Error exporting to Google Sheets: {error_msg}")
            return {
                'success': False,
                'exported': 0,
                'message': f'Failed to export to Google Sheets: {error_msg}'
            }
    
    def read_content_ideas(self, sheet_name='Content Ideas'):
        """Read content ideas from Google Sheets"""
        try:
            response = self.service.spreadsheets().values().get(
                spreadsheetId=self.spreadsheet_id,
                range=f"{sheet_name}!A2:I"
            ).execute()
            
            rows = response.get('values', [])
            ideas = []
            
            for row in rows:
                if len(row) > 0:
                    idea = {
                        'ideaid': int(row[0]) if len(row) > 0 and row[0] else None,
                        'title': row[1] if len(row) > 1 else '',
                        'hook': row[2] if len(row) > 2 else '',
                        'description': row[3] if len(row) > 3 else '',
                        'shortformvideoideas': row[4] if len(row) > 4 else '',
                        'generateideaintolongform': row[5].lower() == 'yes' if len(row) > 5 else False,
                        'generateddate': row[6] if len(row) > 6 else '',
                        'topic': row[7] if len(row) > 7 else '',
                        'week': row[8] if len(row) > 8 else ''
                    }
                    ideas.append(idea)
            
            return ideas
        except Exception as e:
            logging.error(f"Error reading from Google Sheets: {str(e)}")
            raise
    
    def sync_to_database(self, db, sheet_name='Content Ideas'):
        """Sync content ideas from Google Sheets to database"""
        try:
            sheet_ideas = self.read_content_ideas(sheet_name)
            added = 0
            updated = 0
            errors = []
            
            for idea_data in sheet_ideas:
                try:
                    # Check if idea exists by ideaid
                    if idea_data['ideaid']:
                        existing = ContentIdeas.query.filter_by(ideaid=idea_data['ideaid']).first()
                        if existing:
                            # Update existing
                            existing.title = idea_data['title']
                            existing.hook = idea_data['hook']
                            existing.description = idea_data['description']
                            existing.shortformvideoideas = idea_data['shortformvideoideas']
                            existing.generateideaintolongform = idea_data['generateideaintolongform']
                            existing.topic = idea_data['topic']
                            existing.week = idea_data['week']
                            updated += 1
                        else:
                            # Create new with specific ID
                            new_idea = ContentIdeas(
                                title=idea_data['title'],
                                hook=idea_data['hook'],
                                description=idea_data['description'],
                                shortformvideoideas=idea_data['shortformvideoideas'],
                                generateideaintolongform=idea_data['generateideaintolongform'],
                                topic=idea_data['topic'],
                                week=idea_data['week']
                            )
                            db.session.add(new_idea)
                            added += 1
                    else:
                        # Create new without ID (will auto-generate)
                        new_idea = ContentIdeas(
                            title=idea_data['title'],
                            hook=idea_data['hook'],
                            description=idea_data['description'],
                            shortformvideoideas=idea_data['shortformvideoideas'],
                            generateideaintolongform=idea_data['generateideaintolongform'],
                            topic=idea_data['topic'],
                            week=idea_data['week']
                        )
                        db.session.add(new_idea)
                        added += 1
                except Exception as e:
                    error_msg = f"Error processing idea '{idea_data.get('title', 'Unknown')}': {str(e)}"
                    errors.append(error_msg)
                    logging.error(error_msg)
            
            db.session.commit()
            
            return {
                'success': len(errors) == 0,
                'added': added,
                'updated': updated,
                'errors': errors
            }
        except Exception as e:
            db.session.rollback()
            logging.error(f"Error syncing from Google Sheets: {str(e)}")
            raise
