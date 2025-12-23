import { useQuery, useMutation } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TrendingUp, TrendingDown, Download, Upload } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

interface CryptoData {
  id: number;
  name: string;
  symbol: string;
  slug: string;
  cmc_rank: number;
  quote: {
    USD: {
      price: number;
      percent_change_24h: number;
      percent_change_7d: number;
      market_cap: number;
      volume_24h: number;
    };
  };
}

interface CryptoResponse {
  data: CryptoData[];
}

export default function CryptoTrendingPage() {
  const { toast } = useToast();
  const { data, isLoading, error } = useQuery<CryptoResponse>({
    queryKey: ['/api/crypto-trending'],
  });

  const exportToPDF = async () => {
    const today = new Date();
    const dateStr = today.toISOString().split('T')[0]; // YYYY-MM-DD format
    const filename = `Crypto Trends ${dateStr}.pdf`;
    
    // Create a temporary container for PDF content
    const tempContainer = document.createElement('div');
    tempContainer.style.position = 'absolute';
    tempContainer.style.left = '-9999px';
    tempContainer.style.top = '0';
    tempContainer.style.backgroundColor = '#ffffff';
    tempContainer.style.padding = '20px';
    tempContainer.style.width = '900px';
    
    // Add title
    const title = document.createElement('h1');
    title.textContent = 'Crypto Trending';
    title.style.fontSize = '24px';
    title.style.fontWeight = 'bold';
    title.style.marginBottom = '10px';
    title.style.color = '#111827';
    
    const subtitle = document.createElement('p');
    subtitle.textContent = `Top 100 by 24h Change - ${dateStr}`;
    subtitle.style.fontSize = '14px';
    subtitle.style.color = '#6b7280';
    subtitle.style.marginBottom = '20px';
    
    // Create a custom table for PDF with better formatting
    const pdfTable = document.createElement('table');
    pdfTable.style.width = '100%';
    pdfTable.style.borderCollapse = 'collapse';
    pdfTable.style.fontSize = '9px';
    pdfTable.style.tableLayout = 'fixed';
    
    // Create header
    const thead = document.createElement('thead');
    const headerRow = document.createElement('tr');
    headerRow.style.backgroundColor = '#f9fafb';
    headerRow.style.borderBottom = '1px solid #e5e7eb';
    
    const headers = ['Rank', 'Name & Symbol', 'Price', '24h %', '7d %', 'Market Cap', 'Volume'];
    const colWidths = ['8%', '22%', '14%', '14%', '14%', '14%', '14%'];
    
    headers.forEach((header, index) => {
      const th = document.createElement('th');
      th.textContent = header;
      th.style.padding = '6px 4px';
      th.style.textAlign = 'left';
      th.style.fontSize = '8px';
      th.style.fontWeight = 'bold';
      th.style.color = '#374151';
      th.style.width = colWidths[index];
      th.style.border = '1px solid #e5e7eb';
      headerRow.appendChild(th);
    });
    
    thead.appendChild(headerRow);
    pdfTable.appendChild(thead);
    
    // Create body with crypto data
    const tbody = document.createElement('tbody');
    const originalRows = document.querySelectorAll('#crypto-content tbody tr');
    
    originalRows.forEach((row, rowIndex) => {
      const newRow = document.createElement('tr');
      newRow.style.borderBottom = '1px solid #e5e7eb';
      if (rowIndex % 2 === 1) {
        newRow.style.backgroundColor = '#f9fafb';
      }
      
      const cells = row.querySelectorAll('td');
      cells.forEach((cell, cellIndex) => {
        const newCell = document.createElement('td');
        newCell.style.padding = '4px';
        newCell.style.fontSize = '8px';
        newCell.style.lineHeight = '1.3';
        newCell.style.border = '1px solid #e5e7eb';
        newCell.style.width = colWidths[cellIndex];
        newCell.style.verticalAlign = 'top';
        
        if (cellIndex === 1) {
          // Name column - handle specially
          const nameSpan = cell.querySelector('.font-medium');
          const symbolSpan = cell.querySelector('.text-gray-500');
          if (nameSpan && symbolSpan) {
            const nameDiv = document.createElement('div');
            nameDiv.style.fontSize = '8px';
            nameDiv.style.fontWeight = 'bold';
            nameDiv.style.lineHeight = '1.2';
            nameDiv.style.marginBottom = '1px';
            nameDiv.textContent = nameSpan.textContent || '';
            
            const symbolDiv = document.createElement('div');
            symbolDiv.style.fontSize = '7px';
            symbolDiv.style.color = '#6b7280';
            symbolDiv.style.lineHeight = '1.2';
            symbolDiv.textContent = symbolSpan.textContent || '';
            
            newCell.appendChild(nameDiv);
            newCell.appendChild(symbolDiv);
          } else {
            newCell.textContent = cell.textContent || '';
          }
        } else {
          // Copy content for other columns
          newCell.innerHTML = cell.innerHTML;
        }
        
        newRow.appendChild(newCell);
      });
      
      tbody.appendChild(newRow);
    });
    
    pdfTable.appendChild(tbody);
    
    tempContainer.appendChild(title);
    tempContainer.appendChild(subtitle);
    tempContainer.appendChild(pdfTable);
    document.body.appendChild(tempContainer);

    try {
      const canvas = await html2canvas(tempContainer, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
        width: 900,
        height: tempContainer.scrollHeight
      });
      
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF();
      
      const imgWidth = 210;
      const pageHeight = 295;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      let heightLeft = imgHeight;
      
      let position = 0;
      
      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;
      
      while (heightLeft >= 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
      }
      
      pdf.save(filename);
    } catch (error) {
      console.error('Error generating PDF:', error);
    } finally {
      // Clean up temporary container
      document.body.removeChild(tempContainer);
    }
  };

  const uploadMutation = useMutation({
    mutationFn: async (cryptoData: any[]) => {
      const response = await apiRequest("POST", "/api/crypto/upload-to-drive", {
        cryptoData
      });
      
      return await response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Upload Information", 
        description: data.message + " " + data.suggestion,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Upload failed",
        description: error.message || "Failed to upload crypto report",
        variant: "destructive",
      });
    },
  });

  const downloadMutation = useMutation({
    mutationFn: async (cryptoData: any[]) => {
      const response = await apiRequest("POST", "/api/crypto/download-report", {
        cryptoData
      });
      
      // Create download from response
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = response.headers.get('content-disposition')?.split('filename=')[1]?.replace(/"/g, '') || 'crypto-report.txt';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      
      return { success: true };
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Crypto trends report downloaded successfully!",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Download failed",
        description: error.message || "Failed to download crypto report",
        variant: "destructive",
      });
    },
  });

  const uploadToGoogleDrive = () => {
    if (!data?.data) {
      toast({
        title: "Error",
        description: "No crypto data available to generate report",
        variant: "destructive",
      });
      return;
    }
    
    uploadMutation.mutate(data.data);
  };

  const downloadReport = () => {
    if (!data?.data) {
      toast({
        title: "Error", 
        description: "No crypto data available to generate report",
        variant: "destructive",
      });
      return;
    }
    
    downloadMutation.mutate(data.data);
  };

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="flex items-center justify-center min-h-64">
          <div className="text-lg text-gray-500">Loading cryptocurrency data...</div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="flex items-center justify-center min-h-64">
          <div className="text-lg text-red-500">Failed to load cryptocurrency data</div>
        </div>
      </div>
    );
  }

  const cryptos = data?.data || [];

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: price < 1 ? 6 : 2,
    }).format(price);
  };

  const formatMarketCap = (marketCap: number) => {
    if (marketCap >= 1e12) {
      return `$${(marketCap / 1e12).toFixed(2)}T`;
    } else if (marketCap >= 1e9) {
      return `$${(marketCap / 1e9).toFixed(2)}B`;
    } else if (marketCap >= 1e6) {
      return `$${(marketCap / 1e6).toFixed(2)}M`;
    } else {
      return `$${marketCap.toFixed(2)}`;
    }
  };

  const formatPercent = (percent: number) => {
    const isPositive = percent >= 0;
    return (
      <div className={`flex items-center justify-end ${isPositive ? 'text-green-600' : 'text-red-600'}`}>
        {isPositive ? <TrendingUp className="w-4 h-4 mr-1" /> : <TrendingDown className="w-4 h-4 mr-1" />}
        {isPositive ? '+' : ''}{percent.toFixed(2)}%
      </div>
    );
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <h2 className="text-2xl font-semibold text-gray-900">Crypto Price Trends</h2>
            <Badge variant="outline" className="text-sm">
              Top 100 by 24h Change
            </Badge>
          </div>
          <div className="flex items-center space-x-2">
            <Button onClick={exportToPDF} variant="outline" className="flex items-center space-x-2">
              <Download className="w-4 h-4" />
              <span>Export PDF</span>
            </Button>
            <Button 
              onClick={downloadReport} 
              variant="outline" 
              className="flex items-center space-x-2"
              disabled={downloadMutation.isPending}
            >
              <Download className="w-4 h-4" />
              <span>{downloadMutation.isPending ? 'Downloading...' : 'Download Report'}</span>
            </Button>
            <Button 
              onClick={() => window.open('https://drive.google.com/drive/folders/1_4B_wt3Sr5lkWyToS9vwbnXtLCsSBHQA', '_blank')} 
              variant="outline" 
              className="flex items-center space-x-2"
            >
              <Upload className="w-4 h-4" />
              <span>Open Crypto Folder</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Content */}
      <div className="flex-1 overflow-auto">
        <div id="crypto-content" className="bg-white">
        <table className="w-full table-fixed divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="w-16 px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Rank
              </th>
              <th className="w-48 px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Name
              </th>
              <th className="w-24 px-3 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                Price
              </th>
              <th className="w-24 px-3 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                24h %
              </th>
              <th className="w-24 px-3 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                7d %
              </th>
              <th className="w-28 px-3 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                Market Cap
              </th>
              <th className="w-28 px-3 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                Volume
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {cryptos.map((crypto) => (
              <tr key={crypto.id} className="hover:bg-gray-50">
                <td className="px-3 py-3 whitespace-nowrap">
                  <Badge variant="secondary" className="text-xs">
                    #{crypto.cmc_rank}
                  </Badge>
                </td>
                <td className="px-3 py-3 whitespace-nowrap">
                  <div className="truncate">
                    <div className="text-sm font-medium text-gray-900 truncate">{crypto.name}</div>
                    <div className="text-sm text-gray-500">{crypto.symbol}</div>
                  </div>
                </td>
                <td className="px-3 py-3 whitespace-nowrap text-right text-sm font-medium text-gray-900">
                  {formatPrice(crypto.quote.USD.price)}
                </td>
                <td className="px-3 py-3 whitespace-nowrap text-right text-sm">
                  {formatPercent(crypto.quote.USD.percent_change_24h)}
                </td>
                <td className="px-3 py-3 whitespace-nowrap text-right text-sm">
                  {formatPercent(crypto.quote.USD.percent_change_7d)}
                </td>
                <td className="px-3 py-3 whitespace-nowrap text-right text-sm font-medium text-gray-900">
                  {formatMarketCap(crypto.quote.USD.market_cap)}
                </td>
                <td className="px-3 py-3 whitespace-nowrap text-right text-sm text-gray-500">
                  {formatMarketCap(crypto.quote.USD.volume_24h)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </div>
    </div>
  );
}