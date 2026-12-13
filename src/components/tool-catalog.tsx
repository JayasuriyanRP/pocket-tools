import React from 'react';
import { ArrowRight, Search, Star, X, Zap } from 'lucide-react';
import { categories, tools } from '../catalog.ts';
import type { Tool } from '../types/tool.ts';
import { icons } from './tool-icons.ts';

interface ToolCatalogProps {
  category: string;
  favoriteOnly: boolean;
  favorites: string[];
  search: string;
  onSelectCategory: (category: string) => void;
  onSearchChange: (search: string) => void;
  onToggleFavorite: (id: string) => void;
  onOpenTool: (tool: Tool) => void;
}

export function ToolCatalog({
  category,
  favoriteOnly,
  favorites,
  search,
  onSelectCategory,
  onSearchChange,
  onToggleFavorite,
  onOpenTool,
}: ToolCatalogProps) {
  const shown = tools.filter(
    (tool) =>
      (category === 'All tools' || tool.category === category) &&
      (!favoriteOnly || favorites.includes(tool.id)) &&
      `${tool.name} ${tool.description} ${tool.category}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  return (
    <section className="catalog" aria-label="Tools">
      <div className="section-heading">
        <div>
          <h2>
            {favoriteOnly
              ? 'Your favorites'
              : category === 'All tools'
                ? 'Find your next little lifesaver'
                : `${category} tools`}
          </h2>
          <p>
            {favoriteOnly
              ? 'The tools you come back to, all in one place.'
              : 'Useful tools. Zero fuss. Pick one and get going.'}
          </p>
        </div>
        <label className="search-box">
          <Search size={19} />
          <input
            aria-label="Search tools"
            placeholder="Search tools..."
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
          />
          {search && (
            <button
              className="icon-button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
            >
              <X size={15} />
            </button>
          )}
        </label>
      </div>
      <div className="filter-row">
        {categories.map((value) => (
          <button
            key={value}
            className={`filter-chip ${category === value && !favoriteOnly ? 'active' : ''}`}
            onClick={() => onSelectCategory(value)}
          >
            {value}
          </button>
        ))}
        <span className="tool-count">{shown.length} tools</span>
      </div>
      <div className="tool-grid">
        {shown.map((tool) => {
          const Icon = icons[tool.icon];
          const saved = favorites.includes(tool.id);
          return (
            <article
              className="tool-card"
              data-category={tool.category}
              key={tool.id}
            >
              <div className="card-top">
                <span
                  className={`tool-icon ${tool.category.split(' ')[0].toLowerCase()}`}
                >
                  <Icon size={23} />
                </span>
                <button
                  className={`favorite-button ${saved ? 'saved' : ''}`}
                  aria-label={`${saved ? 'Unfavorite' : 'Favorite'} ${tool.name}`}
                  aria-pressed={saved}
                  onClick={() => onToggleFavorite(tool.id)}
                >
                  <Star size={17} fill={saved ? 'currentColor' : 'none'} />
                </button>
              </div>
              <button className="card-open" onClick={() => onOpenTool(tool)}>
                <h3>{tool.name}</h3>
                <p title={tool.description}>{tool.description}</p>
                <div className="card-bottom">
                  <span>{tool.category}</span>
                  {tool.tag && (
                    <small
                      className={
                        tool.tag === 'Popular' ? 'popular-tag' : 'heavy-tag'
                      }
                    >
                      {tool.tag === 'Popular' && <Zap size={11} />} {tool.tag}
                    </small>
                  )}
                  <ArrowRight size={17} />
                </div>
              </button>
            </article>
          );
        })}
      </div>
      {!shown.length && (
        <div className="empty-state">
          <Search size={32} />
          <h3>{favoriteOnly ? 'No favorites found' : 'No tools found'}</h3>
          <p>
            {favoriteOnly
              ? 'Use the star on a tool to save it here, or clear your search.'
              : 'Try a different search or category.'}
          </p>
          <button
            className="secondary-button"
            onClick={() => {
              onSearchChange('');
              onSelectCategory('All tools');
            }}
          >
            Show all tools
          </button>
        </div>
      )}
    </section>
  );
}
