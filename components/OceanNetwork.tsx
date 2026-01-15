
import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Avatar, ModelHealth, Product } from '../types';
import { Avatars } from './AvatarRegistry';

interface OceanNode extends d3.SimulationNodeDatum {
  id: string;
  name: string;
  type: 'port' | 'guardian';
  stock?: number;
  color: string;
  avatar?: Avatar;
}

interface StreamLine extends d3.SimulationLinkDatum<OceanNode> {
  source: string | OceanNode;
  target: string | OceanNode;
  label: string;
  flow: number;
}

interface OceanNetworkProps {
  isOpen: boolean;
  onClose: () => void;
  health: ModelHealth;
  inventory: Product[];
  onNodeHover?: () => void;
  onNodeSelect?: () => void;
}

const OceanNetwork: React.FC<OceanNetworkProps> = ({ isOpen, onClose, health, inventory, onNodeHover, onNodeSelect }) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [selectedNode, setSelectedNode] = useState<OceanNode | null>(null);

  useEffect(() => {
    if (!isOpen || !svgRef.current) return;

    const width = 1200;
    const height = 900;

    const nodes: OceanNode[] = [
      ...inventory.map(p => ({
        id: p.id,
        name: p.name,
        type: 'port' as const,
        stock: p.stock,
        color: p.stock === 0 ? '#ef4444' : p.stock <= p.minStock ? '#f59e0b' : '#22d3ee'
      })),
      ...Avatars.filter(a => a.isSpecial).map(a => ({
        id: a.name,
        name: a.name,
        type: 'guardian' as const,
        color: '#ffffff',
        avatar: a
      }))
    ];

    const links: StreamLine[] = inventory.map((p, i) => ({
      source: Avatars[i % 2].name,
      target: p.id,
      label: 'Flujo de Suministro',
      flow: Math.random()
    }));

    const svg = d3.select(svgRef.current)
      .attr("viewBox", [0, 0, width, height]);

    svg.selectAll("*").remove();

    const container = svg.append("g");

    const simulation = d3.forceSimulation(nodes)
      .force("link", d3.forceLink(links).id((d: any) => d.id).distance(200))
      .force("charge", d3.forceManyBody().strength(-800))
      .force("center", d3.forceCenter(width / 2, height / 2))
      .force("collision", d3.forceCollide().radius(80));

    const link = container.append("g")
      .selectAll("path")
      .data(links)
      .enter().append("path")
      .attr("fill", "none")
      .attr("stroke", "#1e293b")
      .attr("stroke-width", d => 1 + d.flow * 3)
      .attr("stroke-opacity", 0.3);

    const particles = container.append("g")
      .selectAll("circle")
      .data(links)
      .enter().append("circle")
      .attr("r", 2)
      .attr("fill", "#22d3ee")
      .attr("opacity", 0.8);

    function animateParticles() {
      particles.transition()
        .duration(d => 2000 + (1 - d.flow) * 3000)
        .ease(d3.easeLinear)
        .attrTween("transform", function(d: any) {
          const path = link.filter(l => l === d).node() as SVGPathElement;
          const length = path.getTotalLength();
          return (t: number) => {
            const point = path.getPointAtLength(t * length);
            return `translate(${point.x},${point.y})`;
          };
        })
        .on("end", animateParticles);
    }
    animateParticles();

    const node = container.append("g")
      .selectAll("g")
      .data(nodes)
      .enter().append("g")
      .on("mouseenter", () => onNodeHover?.())
      .on("click", (e, d) => {
        e.stopPropagation();
        onNodeSelect?.();
        setSelectedNode(d);
      });

    node.append("circle")
      .attr("r", d => d.type === 'guardian' ? 40 : 25)
      .attr("fill", "none")
      .attr("stroke", d => d.color)
      .attr("stroke-width", 2)
      .attr("stroke-opacity", 0.2)
      .attr("class", "animate-pulse");

    node.append("circle")
      .attr("r", d => d.type === 'guardian' ? 20 : 12)
      .attr("fill", d => d.type === 'guardian' ? '#0f172a' : d.color)
      .attr("stroke", d => d.color)
      .attr("stroke-width", 1);

    node.append("text")
      .attr("dy", 50)
      .attr("text-anchor", "middle")
      .attr("fill", "#64748b")
      .style("font-size", "8px")
      .style("font-family", "Orbitron")
      .style("text-transform", "uppercase")
      .style("letter-spacing", "2px")
      .text(d => d.name);

    simulation.on("tick", () => {
      link.attr("d", (d: any) => {
        const dx = d.target.x - d.source.x;
        const dy = d.target.y - d.source.y;
        const dr = Math.sqrt(dx * dx + dy * dy);
        return `M${d.source.x},${d.source.y}A${dr},${dr} 0 0,1 ${d.target.x},${d.target.y}`;
      });
      node.attr("transform", (d: any) => `translate(${d.x},${d.y})`);
    });

    return () => { simulation.stop(); };
  }, [isOpen, inventory]);

  if (!isOpen) return null;

  return (
    <div className="absolute inset-0 z-[1] bg-[#020617]/80 flex flex-col animate-fade-in overflow-hidden backdrop-blur-sm">
      <div className="flex-1 relative">
        <svg ref={svgRef} className="w-full h-full" onClick={() => setSelectedNode(null)} />
        
        <div className={`absolute right-10 top-10 w-80 bg-black/60 backdrop-blur-3xl border border-white/5 p-8 rounded-[2rem] transition-all duration-700 ${selectedNode ? 'translate-x-0 opacity-100 shadow-[0_0_50px_rgba(34,211,238,0.1)]' : 'translate-x-full opacity-0'}`}>
          {selectedNode && (
            <div className="space-y-6">
              <div className="flex justify-between items-start">
                <span className="text-[10px] font-orbitron text-cyan-500 uppercase tracking-widest">{selectedNode.type === 'port' ? 'PUERTO COMERCIAL' : 'GUARDIÁN DEL FLUJO'}</span>
                <button onClick={() => setSelectedNode(null)} className="text-zinc-600 hover:text-white transition-all"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M6 18L18 6M6 6l12 12" strokeWidth={2}/></svg></button>
              </div>
              <h3 className="text-2xl font-orbitron text-white uppercase">{selectedNode.name}</h3>
              {selectedNode.type === 'port' && (
                <div className="p-4 bg-white/5 rounded-2xl border border-white/5">
                   <div className="flex justify-between mb-2">
                     <span className="text-[9px] text-zinc-500 font-orbitron">STOCK ACTUAL</span>
                     <span className={`text-[10px] font-mono ${selectedNode.stock === 0 ? 'text-red-500' : 'text-cyan-500'}`}>{selectedNode.stock} Unidades</span>
                   </div>
                   <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                     <div className="h-full bg-cyan-600" style={{ width: `${Math.min(100, (selectedNode.stock! / 50) * 100)}%` }}></div>
                   </div>
                </div>
              )}
              {selectedNode.type === 'guardian' && (
                <p className="text-xs text-zinc-400 italic leading-relaxed">"{selectedNode.avatar?.desc}"</p>
              )}
              <div className="pt-4 border-t border-white/5 flex gap-2 items-center">
                <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
                <span className="text-[8px] font-orbitron text-zinc-600 uppercase tracking-widest">Sinapsis Relacional Activa</span>
              </div>
            </div>
          )}
        </div>
      </div>
      
      <div className="h-16 border-t border-white/5 flex items-center justify-between px-10 bg-black/40 backdrop-blur-xl">
        <div className="flex gap-10">
          <div className="flex items-center gap-3">
            <div className="w-2 h-2 rounded-full bg-cyan-500"></div>
            <span className="text-[9px] font-orbitron text-zinc-500 uppercase tracking-widest">Marea Óptima</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-2 h-2 rounded-full bg-amber-500"></div>
            <span className="text-[9px] font-orbitron text-zinc-500 uppercase tracking-widest">Ruta Lenta</span>
          </div>
        </div>
        <button onClick={onClose} className="text-[9px] font-orbitron text-zinc-600 uppercase hover:text-white transition-colors tracking-widest">Cerrar Navegación</button>
      </div>
    </div>
  );
};

export default OceanNetwork;
