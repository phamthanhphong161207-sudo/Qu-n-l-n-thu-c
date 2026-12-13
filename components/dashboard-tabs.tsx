'use client'

import { Archive, ScrollText, ShoppingBag, TrendingUp, Users } from 'lucide-react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { CustomersPanel } from '@/components/customers/customers-panel'
import { InventoryPanel } from '@/components/inventory/inventory-panel'
import { ReportPanel } from '@/components/reports/report-panel'
import { RecipesPanel } from '@/components/recipes/recipes-panel'
import { SalesPanel } from '@/components/sales/sales-panel'
import type { AppData } from '@/lib/queries'

export function DashboardTabs({ data }: { data: AppData }) {
  // Đổi khi hóa đơn được tạo/sửa/hủy/thu nợ để báo cáo tự tải lại
  const invoiceStamp = data.invoices.reduce(
    (sum, i) => sum + i.id * 31 + i.total + i.paid * 7 + (i.status === 'cancelled' ? 1_000_003 : 0),
    data.invoices.length,
  )

  return (
    <Tabs defaultValue="kho" className="gap-6">
      <TabsList className="h-auto w-full justify-start gap-1 overflow-x-auto rounded-xl border bg-card p-1.5 group-data-horizontal/tabs:h-auto md:w-fit">
        <TabsTrigger value="kho" className="h-10 px-4 data-active:bg-primary data-active:text-primary-foreground">
          <Archive aria-hidden="true" />
          Kho dược liệu
        </TabsTrigger>
        <TabsTrigger value="don" className="h-10 px-4 data-active:bg-primary data-active:text-primary-foreground">
          <ScrollText aria-hidden="true" />
          Đơn thuốc
        </TabsTrigger>
        <TabsTrigger value="ban" className="h-10 px-4 data-active:bg-primary data-active:text-primary-foreground">
          <ShoppingBag aria-hidden="true" />
          Bán hàng
        </TabsTrigger>
        <TabsTrigger value="khach" className="h-10 px-4 data-active:bg-primary data-active:text-primary-foreground">
          <Users aria-hidden="true" />
          Khách hàng
        </TabsTrigger>
        <TabsTrigger value="bao-cao" className="h-10 px-4 data-active:bg-primary data-active:text-primary-foreground">
          <TrendingUp aria-hidden="true" />
          Báo cáo
        </TabsTrigger>
      </TabsList>

      <TabsContent value="kho">
        <InventoryPanel herbs={data.herbs} movements={data.movements} />
      </TabsContent>
      <TabsContent value="don">
        <RecipesPanel herbs={data.herbs} recipes={data.recipes} />
      </TabsContent>
      <TabsContent value="ban">
        <SalesPanel
          herbs={data.herbs}
          recipes={data.recipes}
          customers={data.customers}
          invoices={data.invoices}
          settings={data.settings}
        />
      </TabsContent>
      <TabsContent value="khach">
        <CustomersPanel customers={data.customerSummaries} invoices={data.invoices} />
      </TabsContent>
      <TabsContent value="bao-cao">
        <ReportPanel refreshKey={invoiceStamp} />
      </TabsContent>
    </Tabs>
  )
}
