import {
  LayoutDashboard,
  Users,
  CreditCard,
  DollarSign,
  TicketCheck,
  Link2,
  ScrollText,
  LogOut,
  Shield,
  UserSearch,
  ClipboardCheck,
  ShieldCheck,
  UsersRound,
  BarChart3,
  AlertTriangle,
  Banknote,
  Receipt,
  Sliders,
  TrendingUp,
  Bug,
  Store,
  RefreshCw,
} from "lucide-react";
import { canAccessRoute, roleLabel } from "@/lib/permissions";
import { NavLink } from "@/components/NavLink";
import { useAuth } from "@/hooks/useAuth";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarFooter,
  useSidebar,
} from "@/components/ui/sidebar";

type NavItem = { title: string; url: string; icon: typeof LayoutDashboard };

const navGroups: { label: string; items: NavItem[] }[] = [
  {
    label: "Overview",
    items: [
      { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard },
    ],
  },
  {
    label: "Affiliates",
    items: [
      { title: "KYC Queue", url: "/kyc", icon: ShieldCheck },
      { title: "Partners", url: "/partners", icon: UsersRound },
      { title: "Affiliate Analytics", url: "/affiliate-analytics", icon: BarChart3 },
      { title: "Fraud Alerts", url: "/fraud", icon: AlertTriangle },
      ...(import.meta.env.MODE !== "production"
        ? [{ title: "🧪 Debug Panel", url: "/admin/affiliate/debug", icon: Bug }]
        : []),
    ],
  },
  {
    label: "Marketplace",
    items: [
      { title: "Active Flows", url: "/active-flows", icon: Store },
      { title: "Review Queue", url: "/review-queue", icon: ClipboardCheck },
    ],
  },
  {
    label: "Sales",
    items: [
      { title: "Sales Stats", url: "/sales-stats", icon: TrendingUp },
    ],
  },
  {
    label: "Finance",
    items: [
      { title: "Payouts", url: "/payouts", icon: Banknote },
      { title: "Commission Log", url: "/commissions", icon: Receipt },
    ],
  },
  {
    label: "Operations",
    items: [
      { title: "User Management", url: "/users", icon: Users },
      { title: "User Deep Dive", url: "/user-deep-dive", icon: UserSearch },
      { title: "Subscription Builder", url: "/subscriptions", icon: CreditCard },
      { title: "Pricing Manager", url: "/pricing", icon: DollarSign },
      { title: "Platform Controls", url: "/platform-controls", icon: Sliders },
      { title: "Redemption Codes", url: "/redemption-codes", icon: TicketCheck },
      { title: "Demo Links", url: "/demo-links", icon: Link2 },
    ],
  },
  {
    label: "Reliability",
    items: [
      { title: "Retry Queue", url: "/retry-queue", icon: RefreshCw },
    ],
  },
  {
    label: "Audit",
    items: [
      { title: "Activity Log", url: "/audit", icon: ScrollText },
    ],
  },
];

export function AppSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const { signOut, user, userRole } = useAuth();

  return (
    <Sidebar collapsible="icon" className="border-r border-sidebar-border">
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="px-4 py-6">
            {!collapsed && (
              <div className="flex items-center gap-2">
                <Shield className="h-5 w-5 text-sidebar-primary" />
                <span className="text-sm font-semibold text-sidebar-accent-foreground tracking-wide">
                  MediaForge
                </span>
              </div>
            )}
            {collapsed && <Shield className="h-5 w-5 text-sidebar-primary" />}
          </SidebarGroupLabel>
        </SidebarGroup>

        {navGroups
          .map((group) => ({
            ...group,
            items: group.items.filter((item) => canAccessRoute(userRole, item.url)),
          }))
          .filter((group) => group.items.length > 0)
          .map((group) => (
            <SidebarGroup key={group.label}>
              {!collapsed && (
                <SidebarGroupLabel className="text-[10px] uppercase tracking-wider text-sidebar-foreground/50">
                  {group.label}
                </SidebarGroupLabel>
              )}
              <SidebarGroupContent>
                <SidebarMenu>
                  {group.items.map((item) => (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton asChild>
                        <NavLink
                          to={item.url}
                          end={item.url === "/dashboard"}
                          className="hover:bg-sidebar-accent"
                          activeClassName="bg-sidebar-accent text-sidebar-primary font-medium"
                        >
                          <item.icon className="mr-2 h-4 w-4" />
                          {!collapsed && <span>{item.title}</span>}
                        </NavLink>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border p-3">
        {!collapsed && (
          <div className="mb-2 px-2">
            <p className="text-xs text-sidebar-foreground truncate">{user?.email}</p>
            <p className="text-xs text-sidebar-foreground/50">{roleLabel(userRole)}</p>
          </div>
        )}
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={signOut} className="hover:bg-sidebar-accent text-sidebar-foreground">
              <LogOut className="mr-2 h-4 w-4" />
              {!collapsed && <span>Sign Out</span>}
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
