"use client";

import {
  BatteryCharging,
  BookOpen,
  Bot,
  Box,
  Camera,
  Coffee,
  Cpu,
  Droplets,
  Fan,
  Gamepad2,
  HardDrive,
  Headphones,
  Keyboard,
  Laptop,
  Monitor,
  Mouse,
  Projector,
  Refrigerator,
  Server,
  Shirt,
  Smartphone,
  Snowflake,
  Sparkles,
  Speaker,
  Tablet,
  Tv,
  Video,
  Watch,
  Wifi,
  Wind,
  Zap,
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
  Watch,
  BatteryCharging,
  Zap,
  BookOpen,
  Keyboard,
  Mouse,
  Wifi,
  HardDrive,
  Server,
  Box,
  Speaker,
  Projector,
  Camera,
  Video,
  Gamepad2,
  Sparkles,
  Snowflake,
  Shirt,
  Refrigerator,
  Coffee,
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
