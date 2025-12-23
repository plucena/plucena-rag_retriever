import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from "recharts";

interface PlatformDistributionProps {
  stats?: {
    linkedinTotal: number;
    tweetsTotal: number;
    youtubeTotal: number;
    tiktokTotal: number;
    podcastsTotal: number;
  };
}

const COLORS = ['#1976D2', '#42A5F5', '#EF5350', '#000000', '#9C27B0'];

export default function PlatformDistribution({ stats }: PlatformDistributionProps) {
  const data = [
    { name: 'LinkedIn', value: stats?.linkedinTotal || 0 },
    { name: 'Twitter', value: stats?.tweetsTotal || 0 },
    { name: 'YouTube', value: stats?.youtubeTotal || 0 },
    { name: 'TikTok', value: stats?.tiktokTotal || 0 },
    { name: 'Podcasts', value: stats?.podcastsTotal || 0 },
  ].filter(item => item.value > 0);

  if (data.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center text-gray-500">
        <div className="text-center">
          <i className="fas fa-chart-pie text-3xl mb-2"></i>
          <p>No data available</p>
          <p className="text-sm">Platform distribution will appear when data is loaded</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            labelLine={false}
            label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
            outerRadius={80}
            fill="#8884d8"
            dataKey="value"
          >
            {data.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
            ))}
          </Pie>
          <Tooltip />
          <Legend />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
