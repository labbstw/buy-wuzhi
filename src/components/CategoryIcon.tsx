"use client";

import {
  Bot,
  Cpu,
  Droplets,
  Fan,
  Headphones,
  Laptop,
  Monitor,
  Smartphone,
  Tablet,
  Tv,
  Wind,
  type LucideProps,
} from "lucide-react";

const ICON_MAP: Record<string, React.ComponentType<LucideProps>> = {
  Droplets,
  Monitor,
  Wind,
  Fan,
  Tv,
  Laptop,
  Smartphone,
  Tablet,
  Headphones,
  Bot,
  Cpu,
};

export function CategoryIcon({
  name,
  className = "h-5 w-5",
}: {
  name: string;
  className?: string;
}) {
  const Icon = ICON_MAP[name] ?? Cpu;
  return <Icon className={className} />;
}
