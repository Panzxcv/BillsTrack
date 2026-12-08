import { Droplet, Home, Wifi, Zap } from 'lucide-react';
import type { BillKey } from '../types';

interface BillCategoryIconProps {
  billKey: BillKey;
  className?: string;
}

export function BillCategoryIcon({ billKey, className = 'w-4 h-4' }: BillCategoryIconProps) {
  switch (billKey) {
    case 'rent':
      return <Home className={className} />;
    case 'water':
      return <Droplet className={className} />;
    case 'electricity':
      return <Zap className={className} />;
    case 'internet':
      return <Wifi className={className} />;
  }
}
