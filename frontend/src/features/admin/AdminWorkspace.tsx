"use client";

import Link from "next/link";
import { Plus, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { naira } from "@/lib/data";
import { PageHead, Panel, Badge, Empty } from "./admin-ui";
import { AdminAnnouncements, AdminAudit, AdminSettings } from "./AdminManagement";
import { AdminStaffAccess } from "./AdminStaffAccess";
import { useAdminAccess } from "./admin-auth";
import { LiveAdminPlots } from "./LiveAdminPlots";
import { LiveAdminCoOwnership } from "./LiveAdminCoOwnership";
import { AdminRecentActivity } from "./AdminRecentActivity";
import type { ReservationPage } from "@/lib/reservation-api";
import type { CataloguePaymentPage } from "@/lib/catalogue-access";
import { LiveAdminReservations } from "./LiveAdminReservations";
import { LiveAdminDocuments } from "./LiveAdminDocuments";
import { LiveAdminBuyers } from "./LiveAdminBuyers";
import { LiveAdminSiteChecks } from "./LiveAdminSiteChecks";
import { FencingWorkspace } from "@/features/fencing/FencingWorkspace";
import type { DocumentPage } from "@/lib/document-api";
import { usePropertyResource, type LivePlot, type Page } from "@/lib/property-api";

function Overview() {
  const { permissions } = useAdminAccess();
  const can = (section: string) => permissions.includes(section);
  const liveDocuments = usePropertyResource<DocumentPage>(
    "/admin/documents",
    true,
    can("documents"),
  );
  const livePlots = usePropertyResource<
    Page<LivePlot> & { stats: { total: number; published: number; drafts: number } }
  >("/admin/plots", true, can("plots"));
  const livePayments = usePropertyResource<CataloguePaymentPage>(
    "/admin/catalogue-access/payments",
    true,
    can("payments"),
  );
  const liveReservations = usePropertyResource<ReservationPage>(
    "/admin/reservations",
    true,
    can("reservations"),
  );
  if (permissions.length === 1 && permissions.includes("dashboard"))
    return (
      <>
        <PageHead
          title="Your admin workspace"
          description="Open an assigned section to get started."
        />
        <Panel title="Your access">
          <p className="p-6">
            You currently have Overview access. Contact a Super Admin to request additional
            sections.
          </p>
        </Panel>
      </>
    );
  return (
    <>
      <PageHead
        eyebrow="YOUR OPERATIONS, AT A GLANCE"
        title="A clear view of your business."
        description="Manage listings, review reservations and follow confirmed payments."
        action={
          can("plots") && (
            <Button asChild>
              <Link href="/admin/plots/new">
                <Plus size={16} />
                Add a plot
              </Link>
            </Button>
          )
        }
      />
      <div className="admin-stat-grid">
        {[
          {
            label: "Total plots",
            value: livePlots.data?.stats.total ?? "…",
            note: "Saved listings",
            href: "/admin/plots",
            section: "plots",
          },
          {
            label: "Published plots",
            value: livePlots.data?.stats.published ?? "…",
            note: "Visible in the catalogue",
            href: "/admin/plots",
            section: "plots",
          },
          {
            label: "Active reservations",
            value: liveReservations.data?.stats.active ?? "…",
            note: "Confirmed reservations",
            href: "/admin/reservations",
            section: "reservations",
          },
          {
            label: "Annual access collected",
            value: livePayments.data ? naira(livePayments.data.paid) : "…",
            note: "Annual access payments",
            href: "/admin/payments",
            section: "payments",
          },
        ]
          .filter((item) => can(item.section))
          .map((item) => (
            <Link key={item.label} href={item.href} className="admin-stat">
              <span>{item.label}</span>
              <strong>{item.value}</strong>
              <p>
                {item.note}
                <ArrowUpRight size={14} />
              </p>
            </Link>
          ))}
      </div>
      {[livePlots.error, livePayments.error, liveReservations.error]
        .filter(Boolean)
        .map((error, i) => (
          <p key={i} role="alert" className="mb-4 rounded-xl bg-red-50 p-4 text-red-800">
            {error}
          </p>
        ))}
      <div className="admin-overview-bottom">
        {can("documents") && (
          <Panel
            title="Documents"
            description="Uploaded files linked to plots and buyers."
            action={
              <Link href="/admin/documents" className="admin-text-link">
                Open documents
                <ArrowUpRight size={14} />
              </Link>
            }
          >
            <p className="p-6">
              {liveDocuments.error ||
                (liveDocuments.data
                  ? `${liveDocuments.data.stats.total} uploaded documents.`
                  : "Loading documents…")}
            </p>
          </Panel>
        )}
        {can("payments") && (
          <Panel
            title="Collections overview"
            description="Confirmed annual catalogue access payments."
            action={
              <Link href="/admin/payments" className="admin-text-link">
                Open payments
                <ArrowUpRight size={14} />
              </Link>
            }
          >
            <div className="p-6">
              <p className="text-3xl font-semibold">
                {livePayments.data ? naira(livePayments.data.paid) : "…"}
              </p>
              <p className="mt-3 text-sm text-slate-700">
                Land purchases and instalments are paid separately from annual access.
              </p>
            </div>
          </Panel>
        )}
        {can("reservations") && (
          <Panel
            title="Recent reservations"
            description="Buyer checkout and reservation records from the database."
            action={
              <Link href="/admin/reservations" className="admin-text-link">
                View all
                <ArrowUpRight size={14} />
              </Link>
            }
          >
            <div className="admin-table-scroll">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Buyer / plot</th>
                    <th>Fee</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {liveReservations.data?.items.slice(0, 5).map((row) => (
                    <tr key={row.id}>
                      <td>
                        <p>{row.buyer?.name}</p>
                        <p>{row.plot.code}</p>
                      </td>
                      <td>{naira(row.amount)}</td>
                      <td>{row.status.replaceAll("_", " ")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!liveReservations.loading && !liveReservations.data?.items.length && (
                <p className="p-5">No reservations yet. Buyer checkouts will appear here.</p>
              )}
            </div>
          </Panel>
        )}
        {can("plots") && (
          <Panel
            title="Your plot portfolio"
            description="Recent listings and publication status."
            action={
              <Link href="/admin/plots" className="admin-text-link">
                View all plots
                <ArrowUpRight size={14} />
              </Link>
            }
          >
            <div className="admin-table-scroll">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Plot</th>
                    <th>Price</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {livePlots.data?.items.slice(0, 5).map((plot) => (
                    <tr key={plot.id}>
                      <td>
                        <Link href={"/admin/plots/" + plot.code} className="admin-text-link">
                          {plot.title || plot.code}
                        </Link>
                        <p>{plot.code}</p>
                      </td>
                      <td>{naira(Number(plot.price))}</td>
                      <td>
                        <Badge>{plot.publication}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!livePlots.loading && !livePlots.data?.items.length && (
                <p className="p-5">No listings yet. Add your first plot to get started.</p>
              )}
            </div>
          </Panel>
        )}
        {can("audit") && (
          <Panel title="Recent activity">
            <AdminRecentActivity />
          </Panel>
        )}
      </div>
    </>
  );
}

export default function AdminWorkspace({ module = "dashboard" }: { module?: string }) {
  const modules: Record<string, React.ReactNode> = {
    dashboard: <Overview />,
    plots: <LiveAdminPlots />,
    documents: <LiveAdminDocuments />,
    customers: <LiveAdminBuyers />,
    reservations: <LiveAdminReservations />,
    payments: <LiveAdminReservations payments />,
    "site-checks": <LiveAdminSiteChecks />,
    "fencing-tagging": <FencingWorkspace admin />,
    "co-ownership": <LiveAdminCoOwnership />,
    announcements: <AdminAnnouncements />,
    staff: <AdminStaffAccess />,
    audit: <AdminAudit />,
    settings: <AdminSettings />,
    catalogue: <LiveAdminPlots catalogue />,
  };
  return (
    modules[module] || (
      <Empty
        title="Workspace not found"
        action={
          <Button asChild>
            <Link href="/admin">Back to overview</Link>
          </Button>
        }
      />
    )
  );
}
