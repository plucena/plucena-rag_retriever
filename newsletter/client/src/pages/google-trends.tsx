import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { TrendingUp, Brain, Coins, Download } from "lucide-react";
import { GoogleTrendsWeightedTopics } from "@/components/google-trends-weighted-topics";
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

interface RelatedQuery {
  query: string;
  value: number;
  formatted_value: string;
  link: string;
}

interface TrendsData {
  related_queries?: {
    top?: RelatedQuery[];
    rising?: RelatedQuery[];
  };
}

export default function GoogleTrendsPage() {
  const [activeTab, setActiveTab] = useState("ai");

  const { data: aiTrends, isLoading: aiLoading, error: aiError } = useQuery<TrendsData>({
    queryKey: ["/api/google-trends/ai"],
    enabled: activeTab === "ai"
  });

  const { data: cryptoTrends, isLoading: cryptoLoading, error: cryptoError } = useQuery<TrendsData>({
    queryKey: ["/api/google-trends/crypto"],
    enabled: activeTab === "crypto"
  });

  // Always fetch both datasets for PDF export
  const { data: allAiTrends } = useQuery<TrendsData>({
    queryKey: ["/api/google-trends/ai"],
  });

  const { data: allCryptoTrends } = useQuery<TrendsData>({
    queryKey: ["/api/google-trends/crypto"],
  });

  const exportToPDF = async () => {
    const today = new Date();
    const dateStr = today.toISOString().split('T')[0];
    const filename = `Global Trends ${dateStr}.pdf`;
    
    // Create a temporary container for PDF content
    const tempContainer = document.createElement('div');
    tempContainer.style.position = 'absolute';
    tempContainer.style.left = '-9999px';
    tempContainer.style.top = '0';
    tempContainer.style.backgroundColor = '#ffffff';
    tempContainer.style.padding = '20px';
    tempContainer.style.width = '900px';
    tempContainer.style.fontFamily = 'Arial, sans-serif';
    
    // Add title
    const title = document.createElement('h1');
    title.textContent = 'Global Trends Report';
    title.style.fontSize = '24px';
    title.style.fontWeight = 'bold';
    title.style.marginBottom = '10px';
    title.style.color = '#111827';
    title.style.textAlign = 'center';
    
    const subtitle = document.createElement('p');
    subtitle.textContent = `AI and Cryptocurrency Trends - ${dateStr}`;
    subtitle.style.fontSize = '14px';
    subtitle.style.color = '#6b7280';
    subtitle.style.marginBottom = '30px';
    subtitle.style.textAlign = 'center';
    
    tempContainer.appendChild(title);
    tempContainer.appendChild(subtitle);
    
    // Function to create trend section
    const createTrendSection = (data: TrendsData | undefined, sectionTitle: string, icon: string) => {
      const section = document.createElement('div');
      section.style.marginBottom = '30px';
      
      const sectionHeader = document.createElement('h2');
      sectionHeader.textContent = `${icon} ${sectionTitle}`;
      sectionHeader.style.fontSize = '18px';
      sectionHeader.style.fontWeight = 'bold';
      sectionHeader.style.marginBottom = '15px';
      sectionHeader.style.color = '#374151';
      sectionHeader.style.borderBottom = '2px solid #e5e7eb';
      sectionHeader.style.paddingBottom = '5px';
      
      section.appendChild(sectionHeader);
      
      if (!data?.related_queries) {
        const noData = document.createElement('p');
        noData.textContent = 'No trends data available';
        noData.style.color = '#6b7280';
        noData.style.fontSize = '12px';
        section.appendChild(noData);
        return section;
      }
      
      const { top = [], rising = [] } = data.related_queries;
      
      // Rising queries
      if (rising.length > 0) {
        
        const risingGrid = document.createElement('div');
        risingGrid.style.display = 'grid';
        risingGrid.style.gridTemplateColumns = 'repeat(3, 1fr)';
        risingGrid.style.gap = '10px';
        risingGrid.style.marginBottom = '20px';
        
        rising.slice(0, 9).forEach(query => {
          const queryCard = document.createElement('div');
          queryCard.style.border = '1px solid #e5e7eb';
          queryCard.style.padding = '8px';
          queryCard.style.borderRadius = '4px';
          queryCard.style.backgroundColor = '#f9fafb';
          
          const queryName = document.createElement('div');
          queryName.textContent = query.query;
          queryName.style.fontSize = '10px';
          queryName.style.fontWeight = 'bold';
          queryName.style.marginBottom = '2px';
          
          const queryValue = document.createElement('div');
          queryValue.textContent = query.formatted_value;
          queryValue.style.fontSize = '9px';
          queryValue.style.color = '#6b7280';
          
          queryCard.appendChild(queryName);
          queryCard.appendChild(queryValue);
          risingGrid.appendChild(queryCard);
        });
        
        section.appendChild(risingGrid);
      }
      
      // Top queries
      if (top.length > 0) {
        
        const topGrid = document.createElement('div');
        topGrid.style.display = 'grid';
        topGrid.style.gridTemplateColumns = 'repeat(3, 1fr)';
        topGrid.style.gap = '10px';
        topGrid.style.marginBottom = '20px';
        
        top.slice(0, 9).forEach(query => {
          const queryCard = document.createElement('div');
          queryCard.style.border = '1px solid #e5e7eb';
          queryCard.style.padding = '8px';
          queryCard.style.borderRadius = '4px';
          queryCard.style.backgroundColor = '#f8fafc';
          
          const queryName = document.createElement('div');
          queryName.textContent = query.query;
          queryName.style.fontSize = '10px';
          queryName.style.fontWeight = 'bold';
          queryName.style.marginBottom = '2px';
          
          const queryValue = document.createElement('div');
          queryValue.textContent = query.formatted_value;
          queryValue.style.fontSize = '9px';
          queryValue.style.color = '#6b7280';
          
          queryCard.appendChild(queryName);
          queryCard.appendChild(queryValue);
          topGrid.appendChild(queryCard);
        });
        
        section.appendChild(topGrid);
      }
      
      return section;
    };
    
    // Add AI trends section
    tempContainer.appendChild(createTrendSection(allAiTrends, 'AI Trends', '🧠'));
    
    // Add Crypto trends section
    tempContainer.appendChild(createTrendSection(allCryptoTrends, 'Cryptocurrency Trends', '🪙'));
    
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
      document.body.removeChild(tempContainer);
    }
  };

  const handleQueryClick = (query: RelatedQuery, index: number) => {
    if (query.link) {
      window.open(query.link, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <TrendingUp className="w-6 h-6 text-primary" />
          <div>
            <h1 className="text-2xl font-bold">Trends</h1>
            <p className="text-sm text-muted-foreground">
              Explore the latest trending search queries related to AI and Crypto from the past month
            </p>
          </div>
        </div>
        <Button onClick={exportToPDF} variant="outline" className="flex items-center space-x-2">
          <Download className="w-4 h-4" />
          <span>Export PDF</span>
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="ai" className="flex items-center gap-2">
            <Brain className="w-4 h-4" />
            AI Trends
          </TabsTrigger>
          <TabsTrigger value="crypto" className="flex items-center gap-2">
            <Coins className="w-4 h-4" />
            Crypto Trends
          </TabsTrigger>
        </TabsList>

        <TabsContent value="ai" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Brain className="w-5 h-5 text-blue-600" />
                AI Related Trends
              </CardTitle>
            </CardHeader>
            <CardContent>
              <GoogleTrendsWeightedTopics
                data={aiTrends}
                onQueryClick={handleQueryClick}
                loading={aiLoading}
                topic="AI"
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="crypto" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Coins className="w-5 h-5 text-orange-600" />
                Crypto Related Trends
              </CardTitle>
            </CardHeader>
            <CardContent>
              <GoogleTrendsWeightedTopics
                data={cryptoTrends}
                onQueryClick={handleQueryClick}
                loading={cryptoLoading}
                topic="Crypto"
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}