import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";

const mockData = [
  { name: "Jan", likes: 4000, comments: 2400, shares: 2400 },
  { name: "Feb", likes: 3000, comments: 1398, shares: 2210 },
  { name: "Mar", likes: 2000, comments: 9800, shares: 2290 },
  { name: "Apr", likes: 2780, comments: 3908, shares: 2000 },
  { name: "May", likes: 1890, comments: 4800, shares: 2181 },
  { name: "Jun", likes: 2390, comments: 3800, shares: 2500 },
];

export default function EngagementChart() {
  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={mockData}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="name" />
          <YAxis />
          <Tooltip />
          <Legend />
          <Line 
            type="monotone" 
            dataKey="likes" 
            stroke="hsl(207, 90%, 54%)" 
            strokeWidth={2}
            name="Likes"
          />
          <Line 
            type="monotone" 
            dataKey="comments" 
            stroke="hsl(142, 76%, 36%)" 
            strokeWidth={2}
            name="Comments"
          />
          <Line 
            type="monotone" 
            dataKey="shares" 
            stroke="hsl(38, 92%, 50%)" 
            strokeWidth={2}
            name="Shares"
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
