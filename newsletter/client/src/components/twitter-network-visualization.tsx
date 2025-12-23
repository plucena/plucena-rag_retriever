import React, { useRef, useEffect } from 'react';
import * as d3 from 'd3';
import { Button } from '@/components/ui/button';
import { Bot } from 'lucide-react';

interface TwitterNetworkVisualizationProps {
  topics: any[];
  onTopicClick: (topic: any, index: number) => void;
}

interface Node extends d3.SimulationNodeDatum {
  id: string;
  index: number;
  topic: any;
  keywords: string[];
  color: string;
  radius: number;
  width: number;
  height: number;
}

interface Link {
  source: string | Node;
  target: string | Node;
  strength: number;
}

export function TwitterNetworkVisualization({ topics, onTopicClick }: TwitterNetworkVisualizationProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!topics || topics.length === 0 || !svgRef.current) return;

    // Clear previous visualization
    d3.select(svgRef.current).selectAll("*").remove();

    const container = containerRef.current!;
    const width = Math.max(container.clientWidth, 1000);
    const height = Math.max(600, Math.min(1000, topics.length * 25));

    const svg = d3.select(svgRef.current)
      .attr('width', width)
      .attr('height', height)
      .attr('viewBox', `0 0 ${width} ${height}`)
      .style('max-width', '100%')
      .style('height', 'auto');

    // Add zoom behavior
    const g = svg.append('g');
    
    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.5, 5])
      .on('zoom', (event) => {
        g.attr('transform', event.transform);
      });

    svg.call(zoom);

    // Create nodes from topics
    const nodes: Node[] = topics.map((topic, index) => {
      const keywords = topic.top_keywords && Array.isArray(topic.top_keywords) 
        ? topic.top_keywords 
        : topic.keywords && Array.isArray(topic.keywords) 
          ? topic.keywords.map((k: any) => k.word || k)
          : [];

      // Determine node color based on keywords
      let color = '#94a3b8'; // default gray
      const keywordString = keywords.join(' ').toLowerCase();
      
      if (keywordString.includes('ai') || keywordString.includes('model') || 
          keywordString.includes('machine') || keywordString.includes('learning') ||
          keywordString.includes('intelligence') || keywordString.includes('chatgpt')) {
        color = '#3b82f6'; // blue for AI topics
      } else if (keywordString.includes('open') || keywordString.includes('source')) {
        color = '#10b981'; // green for open source
      } else if (keywordString.includes('space') || keywordString.includes('engineer')) {
        color = '#8b5cf6'; // purple for space/engineering
      } else if (keywordString.includes('research') || keywordString.includes('google')) {
        color = '#f59e0b'; // amber for research/tech companies
      }

      return {
        id: `topic-${index}`,
        index,
        topic,
        keywords,
        color,
        radius: Math.max(30, Math.min(60, keywords.length * 4)), // collision radius
        width: Math.max(120, Math.min(200, keywords.join(', ').length * 6)), // width based on text length
        height: Math.max(40, Math.min(80, Math.ceil(keywords.length / 3) * 20)) // height based on keyword count
      };
    });

    // Create links based on shared keywords
    const links: Link[] = [];
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const nodeA = nodes[i];
        const nodeB = nodes[j];
        
        const sharedKeywords = nodeA.keywords.filter(k => 
          nodeB.keywords.some(k2 => k.toLowerCase() === k2.toLowerCase())
        );
        
        if (sharedKeywords.length > 0) {
          links.push({
            source: nodeA.id,
            target: nodeB.id,
            strength: sharedKeywords.length
          });
        }
      }
    }

    // Create force simulation with boundaries
    const simulation = d3.forceSimulation<Node>(nodes)
      .force('link', d3.forceLink<Node, Link>(links)
        .id(d => d.id)
        .distance(d => Math.max(80, 150 - (d.strength * 20)))
        .strength(d => Math.min(0.3, d.strength * 0.2))
      )
      .force('charge', d3.forceManyBody().strength(-400))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide().radius(d => Math.max(d.width, d.height) / 2 + 10))
      .force('x', d3.forceX(width / 2).strength(0.05))
      .force('y', d3.forceY(height / 2).strength(0.05));

    // Create links
    const link = g.append('g')
      .selectAll('line')
      .data(links)
      .join('line')
      .attr('stroke', '#e5e7eb')
      .attr('stroke-width', d => Math.sqrt(d.strength))
      .attr('stroke-opacity', 0.6);

    // Create drag behavior
    const dragBehavior = d3.drag<SVGCircleElement, Node>()
      .on('start', (event, d) => {
        if (!event.active) simulation.alphaTarget(0.3).restart();
        d.fx = d.x;
        d.fy = d.y;
      })
      .on('drag', (event, d) => {
        d.fx = event.x;
        d.fy = event.y;
      })
      .on('end', (event, d) => {
        if (!event.active) simulation.alphaTarget(0);
        d.fx = null;
        d.fy = null;
      });

    // Create node boxes
    const nodeGroup = g.append('g')
      .selectAll('g')
      .data(nodes)
      .join('g')
      .style('cursor', 'pointer')
      .call(dragBehavior);

    // Add rectangles for nodes
    const nodeRects = nodeGroup.append('rect')
      .attr('width', d => d.width)
      .attr('height', d => d.height)
      .attr('x', d => -d.width / 2)
      .attr('y', d => -d.height / 2)
      .attr('fill', d => d.color)
      .attr('stroke', '#fff')
      .attr('stroke-width', 2)
      .attr('rx', 6)
      .attr('ry', 6);

    // Add topic number labels (small, in corner)
    const topicNumbers = nodeGroup.append('text')
      .attr('x', d => -d.width / 2 + 8)
      .attr('y', d => -d.height / 2 + 12)
      .attr('font-size', '10px')
      .attr('font-weight', 'bold')
      .attr('fill', '#fff')
      .attr('pointer-events', 'none')
      .text(d => d.index + 1);

    // Add keyword labels (main content)
    const keywordLabels = nodeGroup.append('foreignObject')
      .attr('width', d => d.width - 16)
      .attr('height', d => d.height - 20)
      .attr('x', d => -d.width / 2 + 8)
      .attr('y', d => -d.height / 2 + 16)
      .append('xhtml:div')
      .style('width', d => (d.width - 16) + 'px')
      .style('height', d => (d.height - 20) + 'px')
      .style('font-size', '10px')
      .style('color', '#fff')
      .style('font-weight', '500')
      .style('overflow', 'hidden')
      .style('text-align', 'center')
      .style('display', 'flex')
      .style('align-items', 'center')
      .style('justify-content', 'center')
      .style('line-height', '1.2')
      .style('padding', '2px')
      .text(d => d.keywords.slice(0, 8).join(', ')); // Limit to first 8 keywords

    // Add hover tooltips
    const tooltip = d3.select('body').append('div')
      .attr('class', 'tooltip')
      .style('position', 'absolute')
      .style('padding', '10px')
      .style('background', 'rgba(0, 0, 0, 0.8)')
      .style('color', 'white')
      .style('border-radius', '4px')
      .style('pointer-events', 'none')
      .style('opacity', 0)
      .style('font-size', '12px')
      .style('z-index', '1000');

    nodeGroup
      .on('mouseover', (event, d) => {
        tooltip.transition().duration(200).style('opacity', 1);
        tooltip.html(`
          <strong>Topic ${d.index + 1}</strong><br/>
          Keywords: ${d.keywords.join(', ')}<br/>
          Tweets: ${d.topic.related_videos?.length || 0}
        `)
        .style('left', (event.pageX + 10) + 'px')
        .style('top', (event.pageY - 10) + 'px');
      })
      .on('mousemove', (event) => {
        tooltip
        .style('left', (event.pageX + 10) + 'px')
        .style('top', (event.pageY - 10) + 'px');
      })
      .on('mouseout', () => {
        tooltip.transition().duration(200).style('opacity', 0);
      })
      .on('click', (event, d) => {
        onTopicClick(d.topic, d.index);
      });

    // Update positions on simulation tick with boundary constraints
    simulation.on('tick', () => {
      // Constrain nodes within SVG boundaries
      nodes.forEach(d => {
        d.x = Math.max(d.radius + 10, Math.min(width - d.radius - 10, d.x!));
        d.y = Math.max(d.radius + 10, Math.min(height - d.radius - 10, d.y!));
      });

      link
        .attr('x1', d => (d.source as Node).x!)
        .attr('y1', d => (d.source as Node).y!)
        .attr('x2', d => (d.target as Node).x!)
        .attr('y2', d => (d.target as Node).y!);

      nodeGroup
        .attr('transform', d => `translate(${d.x!}, ${d.y!})`);
    });

    // Cleanup
    return () => {
      simulation.stop();
      tooltip.remove();
    };
  }, [topics, onTopicClick]);

  return (
    <div ref={containerRef} className="w-full">
      <div className="mb-4 p-4 bg-blue-50 rounded-lg">
        <h4 className="font-medium text-blue-900 mb-2">Network Visualization Guide</h4>
        <div className="text-sm text-blue-700 space-y-1">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded-full bg-blue-500"></div>
              <span>AI/ML Topics</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded-full bg-green-500"></div>
              <span>Open Source</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded-full bg-purple-500"></div>
              <span>Space/Engineering</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded-full bg-amber-500"></div>
              <span>Research/Tech</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded-full bg-gray-400"></div>
              <span>Other Topics</span>
            </div>
          </div>
          <p>• Connected nodes share common keywords • Hover for details • Click to view tweets • Drag to explore • Mouse wheel to zoom</p>
        </div>
      </div>
      
      <div className="border border-gray-200 rounded-lg bg-gray-50 overflow-hidden">
        <svg ref={svgRef} className="w-full h-auto"></svg>
      </div>
      
      <div className="mt-2 text-sm text-gray-600 text-center">
        <p>Total Topics: {topics.length}</p>
      </div>

      <div className="mt-4 text-center">
        <Button
          variant="outline"
          onClick={() => {
            const allKeywords = topics.flatMap(topic => 
              topic.top_keywords && Array.isArray(topic.top_keywords) 
                ? topic.top_keywords 
                : topic.keywords && Array.isArray(topic.keywords) 
                  ? topic.keywords.map((k: any) => k.word || k)
                  : []
            );
            const uniqueKeywords = Array.from(new Set(allKeywords)).slice(0, 10);
            if (uniqueKeywords.length > 0) {
              window.location.href = `/ask?q=${encodeURIComponent(uniqueKeywords.join(', '))}`;
            }
          }}
          className="px-4 py-2"
        >
          <Bot className="w-4 h-4 mr-2" />
          Ask MyBot About All Topics
        </Button>
      </div>
    </div>
  );
}