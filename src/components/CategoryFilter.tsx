import { CategoryDB, useCategories } from '@/hooks/useCategories';
import { cn } from '@/lib/utils';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { LayoutGrid } from 'lucide-react';

interface CategoryFilterProps {
  selectedCategory: string;
  onCategoryChange: (category: string) => void;
  categories?: CategoryDB[];
  productCounts?: Record<string, number>;
  totalCount?: number;
}

const CategoryFilter = ({
  selectedCategory,
  onCategoryChange,
  categories: externalCategories,
  productCounts,
  totalCount,
}: CategoryFilterProps) => {
  const { data: fetchedCategories = [] } = useCategories();
  const categories = externalCategories ?? fetchedCategories;

  return (
    <ScrollArea className="w-full whitespace-nowrap pb-2">
      <div className="flex items-center gap-2">
        {/* "Todos" pill */}
        <button
          type="button"
          onClick={() => onCategoryChange('todos')}
          className={cn(
            'group inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all duration-200 shrink-0 border active:scale-[0.97]',
            selectedCategory === 'todos'
              ? 'bg-primary text-primary-foreground border-primary shadow-[0_0_20px_-4px_rgba(34,197,94,0.6)]'
              : 'bg-white/[0.03] text-muted-foreground border-white/[0.08] hover:bg-white/[0.07] hover:text-foreground hover:border-white/15'
          )}
        >
          <LayoutGrid className="h-3.5 w-3.5" />
          <span>Todos</span>
          {typeof totalCount === 'number' && (
            <span
              className={cn(
                'text-[11px] px-1.5 py-0.2 rounded-full font-display',
                selectedCategory === 'todos'
                  ? 'bg-black/20 text-primary-foreground'
                  : 'bg-white/[0.06] text-muted-foreground'
              )}
            >
              {totalCount}
            </span>
          )}
        </button>

        {/* Dynamic DB Category pills */}
        {categories.map((category) => {
          const isSelected =
            selectedCategory.toLowerCase() === category.slug.toLowerCase();
          const count = productCounts?.[category.slug.toLowerCase()];

          return (
            <button
              key={category.id}
              type="button"
              onClick={() => onCategoryChange(category.slug)}
              className={cn(
                'group inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all duration-200 shrink-0 border active:scale-[0.97]',
                isSelected
                  ? 'bg-primary text-primary-foreground border-primary shadow-[0_0_20px_-4px_rgba(34,197,94,0.6)]'
                  : 'bg-white/[0.03] text-muted-foreground border-white/[0.08] hover:bg-white/[0.07] hover:text-foreground hover:border-white/15'
              )}
            >
              <span className="text-sm leading-none">{category.icon}</span>
              <span>{category.name}</span>
              {typeof count === 'number' && count > 0 && (
                <span
                  className={cn(
                    'text-[11px] px-1.5 py-0.2 rounded-full font-display',
                    isSelected
                      ? 'bg-black/20 text-primary-foreground'
                      : 'bg-white/[0.06] text-muted-foreground'
                  )}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <ScrollBar orientation="horizontal" className="invisible" />
    </ScrollArea>
  );
};

export default CategoryFilter;
