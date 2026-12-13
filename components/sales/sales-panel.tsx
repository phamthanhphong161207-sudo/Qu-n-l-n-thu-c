'use client'

import { useState } from 'react'
import { Settings2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { SectionBanner } from '@/components/section-banner'
import { InvoiceBuilder } from '@/components/sales/invoice-builder'
import { InvoiceHistory } from '@/components/sales/invoice-history'
import { PaymentSettingsDialog } from '@/components/sales/payment-settings-dialog'
import type { Customer, Herb, InvoiceWithItems, RecipeWithItems, ShopSettings } from '@/lib/types'

type Props = {
  herbs: Herb[]
  recipes: RecipeWithItems[]
  customers: Customer[]
  invoices: InvoiceWithItems[]
  settings: ShopSettings
}

export function SalesPanel({ herbs, recipes, customers, invoices, settings }: Props) {
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [settingsKey, setSettingsKey] = useState(0)

  return (
    <div className="flex flex-col gap-6">
      <SectionBanner
        image="/images/ban-hang.png"
        title="Bán hàng"
        description="Lên hóa đơn từ bài thuốc có sẵn hoặc đơn mới, một khách có thể lấy nhiều đơn thuốc. Kho tự trừ định lượng khi lưu hóa đơn."
      >
        <Button
          variant="outline"
          onClick={() => {
            setSettingsKey((k) => k + 1)
            setSettingsOpen(true)
          }}
        >
          <Settings2 aria-hidden="true" />
          Cài đặt chuyển khoản
        </Button>
      </SectionBanner>

      <InvoiceBuilder herbs={herbs} recipes={recipes} customers={customers} settings={settings} />
      <InvoiceHistory
        invoices={invoices}
        herbs={herbs}
        recipes={recipes}
        customers={customers}
        settings={settings}
      />

      <PaymentSettingsDialog
        key={settingsKey}
        open={settingsOpen}
        settings={settings}
        onOpenChange={setSettingsOpen}
      />
    </div>
  )
}
