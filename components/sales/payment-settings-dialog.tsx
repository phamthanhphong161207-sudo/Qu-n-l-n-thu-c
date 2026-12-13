'use client'

import { useState, useTransition } from 'react'
import { ImageUp, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Field } from '@/components/field'
import { saveShopSettings } from '@/app/actions'
import type { ShopSettings } from '@/lib/types'

const MAX_QR_SIZE = 600

function resizeImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Không đọc được ảnh'))
    reader.onload = () => {
      const img = new Image()
      img.crossOrigin = 'anonymous'
      img.onerror = () => reject(new Error('Ảnh không hợp lệ'))
      img.onload = () => {
        const scale = Math.min(1, MAX_QR_SIZE / Math.max(img.width, img.height))
        const canvas = document.createElement('canvas')
        canvas.width = Math.round(img.width * scale)
        canvas.height = Math.round(img.height * scale)
        const ctx = canvas.getContext('2d')
        if (!ctx) return reject(new Error('Không xử lý được ảnh'))
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        resolve(canvas.toDataURL('image/png'))
      }
      img.src = reader.result as string
    }
    reader.readAsDataURL(file)
  })
}

type Props = {
  open: boolean
  settings: ShopSettings
  onOpenChange: (open: boolean) => void
}

export function PaymentSettingsDialog({ open, settings, onOpenChange }: Props) {
  const [bankName, setBankName] = useState(settings.bankName ?? '')
  const [accountNumber, setAccountNumber] = useState(settings.accountNumber ?? '')
  const [accountHolder, setAccountHolder] = useState(settings.accountHolder ?? '')
  const [qrImage, setQrImage] = useState<string | null>(settings.qrImage)
  const [isPending, startTransition] = useTransition()

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      toast.error('Vui lòng chọn file ảnh')
      return
    }
    try {
      setQrImage(await resizeImage(file))
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không tải được ảnh')
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    startTransition(async () => {
      const res = await saveShopSettings({ bankName, accountNumber, accountHolder, qrImage })
      if (res.ok) {
        toast.success('Đã lưu thông tin chuyển khoản')
        onOpenChange(false)
      } else {
        toast.error(res.error)
      }
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle className="font-serif text-lg">Thông tin chuyển khoản</DialogTitle>
            <DialogDescription>Mã QR và số tài khoản sẽ hiển thị khi khách chọn chuyển khoản.</DialogDescription>
          </DialogHeader>

          <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed p-4">
            {qrImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={qrImage} alt="Mã QR chuyển khoản" className="size-40 rounded-md object-contain" />
            ) : (
              <div className="flex size-40 items-center justify-center rounded-md bg-muted text-sm text-muted-foreground">
                Chưa có mã QR
              </div>
            )}
            <div className="flex gap-2">
              <Button type="button" variant="outline" size="sm" render={<label htmlFor="qr-upload" />}>
                <ImageUp aria-hidden="true" />
                {qrImage ? 'Đổi ảnh QR' : 'Tải ảnh QR'}
              </Button>
              {qrImage ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-destructive hover:text-destructive"
                  onClick={() => setQrImage(null)}
                >
                  <Trash2 aria-hidden="true" />
                  Xóa
                </Button>
              ) : null}
            </div>
            <input id="qr-upload" type="file" accept="image/*" className="sr-only" onChange={handleFile} />
          </div>

          <Field label="Ngân hàng" htmlFor="bank-name">
            <Input
              id="bank-name"
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              placeholder="VD: Vietcombank"
            />
          </Field>
          <Field label="Số tài khoản" htmlFor="bank-account">
            <Input
              id="bank-account"
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              placeholder="0123456789"
              inputMode="numeric"
            />
          </Field>
          <Field label="Chủ tài khoản" htmlFor="bank-holder">
            <Input
              id="bank-holder"
              value={accountHolder}
              onChange={(e) => setAccountHolder(e.target.value)}
              placeholder="NGUYEN VAN A"
            />
          </Field>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Hủy
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? 'Đang lưu...' : 'Lưu'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
