import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Loader2, Download, Upload, FileSpreadsheet, CheckCircle, AlertCircle, FileText } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function GoogleSheetsSync() {
  const [spreadsheetId, setSpreadsheetId] = useState("");
  const [credentials, setCredentials] = useState("");
  const [sheetName, setSheetName] = useState("Trust Sources");
  const { toast } = useToast();

  // Check if credentials are configured in environment
  const { data: configStatus } = useQuery<{ configured: boolean; spreadsheetId: string | null }>({
    queryKey: ['/api/google-sheets/config-status'],
  });

  // Update spreadsheet ID from env if configured
  useEffect(() => {
    if (configStatus?.configured && configStatus?.spreadsheetId) {
      setSpreadsheetId(configStatus.spreadsheetId);
    }
  }, [configStatus]);

  const syncFromSheetsMutation = useMutation({
    mutationFn: async () => {
      // Only send credentials if not configured in env
      const body = configStatus?.configured 
        ? {} 
        : { spreadsheetId, credentials };
      const response = await apiRequest('POST', '/api/google-sheets/sync-from-sheets', body);
      return response.json();
    },
    onSuccess: (data: any) => {
      toast({
        title: "Sync Complete",
        description: `Added ${data.added} trust sources. ${data.errors.length > 0 ? `${data.errors.length} errors occurred.` : ''}`,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Sync Failed",
        description: error.message || "Failed to sync from Google Sheets",
        variant: "destructive",
      });
    },
  });

  const exportToSheetsMutation = useMutation({
    mutationFn: async () => {
      // Only send credentials if not configured in env
      const body = configStatus?.configured 
        ? { sheetName } 
        : { spreadsheetId, credentials, sheetName };
      const response = await apiRequest('POST', '/api/google-sheets/export-to-sheets', body);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Export Complete",
        description: "Trust sources exported to Google Sheets successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Export Failed",
        description: error.message || "Failed to export to Google Sheets",
        variant: "destructive",
      });
    },
  });

  const createTemplateMutation = useMutation({
    mutationFn: async () => {
      // Only send credentials if not configured in env
      const body = configStatus?.configured 
        ? { sheetName } 
        : { spreadsheetId, credentials, sheetName };
      const response = await apiRequest('POST', '/api/google-sheets/create-template', body);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Template Created",
        description: "Template sheet created with example data",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Template Creation Failed",
        description: error.message || "Failed to create template sheet",
        variant: "destructive",
      });
    },
  });

  const isFormValid = configStatus?.configured || (spreadsheetId && credentials);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-gray-600">Manage trust sources using Google Sheets</p>
      </div>

      {/* Configuration Status */}
      {configStatus?.configured ? (
        <Alert>
          <CheckCircle className="h-4 w-4" />
          <AlertDescription className="flex items-center justify-between">
            <span>
              Google Sheets credentials are configured via environment variables. Spreadsheet ID: <strong>{configStatus.spreadsheetId}</strong>
            </span>
            <a 
              href={`https://docs.google.com/spreadsheets/d/${configStatus.spreadsheetId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="ml-4 inline-flex items-center gap-1 text-blue-600 hover:text-blue-800 font-medium"
            >
              <FileSpreadsheet className="h-4 w-4" />
              Open Spreadsheet
            </a>
          </AlertDescription>
        </Alert>
      ) : (
        <>
          {/* Instructions */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Getting Started
              </CardTitle>
              <CardDescription>
                Follow these steps to integrate Google Sheets with your trust sources
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <h3 className="font-semibold">1. Create a Google Service Account</h3>
                <p className="text-sm text-gray-600">
                  Go to{" "}
                  <a
                    href="https://console.cloud.google.com/apis/credentials"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-600 hover:underline"
                  >
                    Google Cloud Console
                  </a>
                  {" "}and create a service account with Google Sheets API enabled.
                </p>
              </div>
              <div className="space-y-2">
                <h3 className="font-semibold">2. Download Credentials JSON</h3>
                <p className="text-sm text-gray-600">
                  Download the service account key as JSON and paste it in the credentials field below.
                </p>
              </div>
              <div className="space-y-2">
                <h3 className="font-semibold">3. Share Your Spreadsheet</h3>
                <p className="text-sm text-gray-600">
                  Share your Google Sheet with the service account email address (found in the credentials JSON).
                </p>
              </div>
              <div className="space-y-2">
                <h3 className="font-semibold">4. Get Spreadsheet ID</h3>
                <p className="text-sm text-gray-600">
                  The spreadsheet ID is in the URL: https://docs.google.com/spreadsheets/d/<strong>[SPREADSHEET_ID]</strong>/edit
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Configuration Form */}
          <Card>
            <CardHeader>
              <CardTitle>Google Sheets Configuration</CardTitle>
              <CardDescription>
                Enter your Google Sheets credentials and spreadsheet details
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="spreadsheetId">Spreadsheet ID</Label>
                <Input
                  id="spreadsheetId"
                  placeholder="1A2B3C4D5E6F7G8H9I0J..."
                  value={spreadsheetId}
                  onChange={(e) => setSpreadsheetId(e.target.value)}
                  data-testid="input-spreadsheet-id"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="sheetName">Sheet Name (optional)</Label>
                <Input
                  id="sheetName"
                  placeholder="Trust Sources"
                  value={sheetName}
                  onChange={(e) => setSheetName(e.target.value)}
                  data-testid="input-sheet-name"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="credentials">Service Account Credentials (JSON)</Label>
                <Textarea
                  id="credentials"
                  placeholder='{"type": "service_account", "project_id": "...", ...}'
                  value={credentials}
                  onChange={(e) => setCredentials(e.target.value)}
                  className="font-mono text-sm h-32"
                  data-testid="input-credentials"
                />
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {/* Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Sync Operations</CardTitle>
          <CardDescription>
            Manage trust sources between database and Google Sheets
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Button
              onClick={() => createTemplateMutation.mutate()}
              disabled={!isFormValid || createTemplateMutation.isPending}
              variant="outline"
              className="w-full"
              data-testid="button-create-template"
            >
              {createTemplateMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <FileSpreadsheet className="h-4 w-4 mr-2" />
              )}
              Create Template
            </Button>

            <Button
              onClick={() => syncFromSheetsMutation.mutate()}
              disabled={!isFormValid || syncFromSheetsMutation.isPending}
              className="w-full bg-green-600 hover:bg-green-700"
              data-testid="button-sync-from-sheets"
            >
              {syncFromSheetsMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Download className="h-4 w-4 mr-2" />
              )}
              Import from Sheets
            </Button>

            <Button
              onClick={() => exportToSheetsMutation.mutate()}
              disabled={!isFormValid || exportToSheetsMutation.isPending}
              className="w-full bg-blue-600 hover:bg-blue-700"
              data-testid="button-export-to-sheets"
            >
              {exportToSheetsMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Upload className="h-4 w-4 mr-2" />
              )}
              Export to Sheets
            </Button>
          </div>

          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              <strong>Import from Sheets:</strong> Reads trust sources from Google Sheets and adds them to the database.
              <br />
              <strong>Export to Sheets:</strong> Exports all trust sources from the database to Google Sheets.
              <br />
              <strong>Create Template:</strong> Creates a template sheet with example data to help you get started.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    </div>
  );
}
