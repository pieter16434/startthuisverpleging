'use client'
import React, { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import AffiliateTab from './AffiliateTab'

const PROVINCES: Record<string, string> = {
  ANT: 'Antwerpen', LIM: 'Limburg', OVL: 'Oost-Vlaanderen',
  VBR: 'Vlaams-Brabant', WVL: 'West-Vlaanderen', VLA: 'Vlaanderen',
}
const STATUS_LABELS: Record<string, string> = {
  pending: 'In afwachting', paid: 'Betaald', refunded: 'Terugbetaald', failed: 'Mislukt',
}
const STATUS_COLORS: Record<string, string> = {
  paid: '#2A3D2E', pending: '#6E6B62', refunded: '#B65436', failed: '#c0392b',
}

type Partner = {
  id: string; name: string; business_name: string; email: string; province: string
  service_type: string; discount_description: string; fee_per_customer: number
  is_active: boolean; notes: string | null; created_at: string
  vat_number: string | null; billing_address: string | null
  website: string | null; phone: string | null; office_address: string | null
  total_codes: number; verified_codes: number
  partner_type: 'service' | 'product'; discount_code: string | null; partner_url: string | null
  has_deal2: boolean; deal1_name: string | null; deal2_name: string | null
  deal2_description: string | null; deal2_fee: number | null
  show_name: boolean
}
type Influencer = {
  id: string; name: string; email: string; platform: string; social_handle: string
  profile_url: string | null; discount_code: string; iban: string | null
  iban_name: string | null; payout_per_use: number; notes: string | null
  is_active: boolean; deactivated_at: string | null; created_at: string
  total_uses: number; total_earnings: number
}

const PLATFORM_LABELS: Record<string, string> = {
  instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube',
  facebook: 'Facebook', other: 'Andere',
}
type Order = {
  id: string; amount_cents: number; status: string; created_at: string; paid_at: string | null
  pdf_main_url: string | null; invoice_number: string | null
  customers: { first_name: string; last_name: string; email: string; province: string }
}

const inputStyle: React.CSSProperties = {
  width: '100%', padding: '9px 12px', border: '1.5px solid #D8D0C0', borderRadius: 8,
  fontSize: 14, background: '#fff', color: '#1A1A17', boxSizing: 'border-box',
  fontFamily: 'inherit', marginBottom: 12,
}
const labelStyle: React.CSSProperties = {
  display: 'block', fontSize: 12, fontWeight: 600, color: '#6E6B62',
  textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4,
}

function Pill({ active }: { active: boolean }) {
  return (
    <span style={{
      display: 'inline-block', padding: '2px 10px', borderRadius: 20, fontSize: 12, fontWeight: 600,
      background: active ? '#E8F5E9' : '#FEE9E7', color: active ? '#2A3D2E' : '#B65436',
      border: `1px solid ${active ? '#A5D6A7' : '#F5C6C0'}`,
    }}>
      {active ? 'Actief' : 'Inactief'}
    </span>
  )
}

export default function AdminDashboard() {
  const router = useRouter()
  const [tab, setTab] = useState<'partners' | 'orders' | 'invoicing' | 'emails' | 'influencers' | 'organizations' | 'leads' | 'affiliate'>('partners')
  const [partners, setPartners] = useState<Partner[]>([])
  const [orders, setOrders] = useState<Order[]>([])
  const [orderStats, setOrderStats] = useState({ total: 0, revenue: 0, pdfPending: 0, revenueThisMonth: 0, revenueLastMonth: 0 })
  const [sendingPdf, setSendingPdf] = useState<string | null>(null)
  const [pdfMsg, setPdfMsg] = useState('')
  const [loading, setLoading] = useState(true)
  const [showAddForm, setShowAddForm] = useState(false)
  const [editPartner, setEditPartner] = useState<Partner | null>(null)
  const [inviteLink, setInviteLink] = useState<{ partnerId: string; name: string; url: string } | null>(null)
  const [formError, setFormError] = useState('')
  const [formLoading, setFormLoading] = useState(false)
  const [successMsg, setSuccessMsg] = useState('')
  const [invoicingData, setInvoicingData] = useState<Record<string, { name: string; business_name: string; province: string; fee: number; months: Record<string, { count: number; amount: number }> }>>({})
  const [invoicingLoaded, setInvoicingLoaded] = useState(false)
  const [emailStats, setEmailStats] = useState<{ total: number; with_consent: number } | null>(null)
  const [editOrder, setEditOrder] = useState<{ id: string; status: string; amount_euros: string; name: string } | null>(null)
  const [editOrderError, setEditOrderError] = useState('')
  const [editOrderLoading, setEditOrderLoading] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState<Partner | null>(null)
  const [deleteLoading, setDeleteLoading] = useState(false)
  const [onboardingLink, setOnboardingLink] = useState<string | null>(null)
  const [onboardingLoading, setOnboardingLoading] = useState(false)
  const [showAddProductForm, setShowAddProductForm] = useState(false)

  // Teamleden state
  type TeamMember = { id: string; name: string; email: string; is_active: boolean; created_at: string }
  const [teamMembersMap, setTeamMembersMap] = useState<Record<string, TeamMember[]>>({})
  const [teamInviteLinkMap, setTeamInviteLinkMap] = useState<Record<string, string>>({})
  const [teamInviteLoading, setTeamInviteLoading] = useState<string | null>(null)
  const [teamDeleteLoading, setTeamDeleteLoading] = useState<string | null>(null)
  const [teamExpandedMap, setTeamExpandedMap] = useState<Record<string, boolean>>({})

  // Organization state
  type OrgAdmin = {
    id: string; name: string; business_name: string; email: string
    service_type: string; discount_description: string; fee_per_customer: number
    code_mode: string; offices_have_own_description: boolean; offices_have_own_billing: boolean
    bundle_invoicing: boolean; vat_number: string | null; billing_address: string | null
    website: string | null; phone: string | null; notes: string | null
    is_active: boolean; created_at: string
    show_name: boolean
    has_deal2: boolean; deal1_name: string | null; deal2_name: string | null
    deal2_description: string | null; deal2_fee: number | null
    offices: { id: string; name: string; email: string; business_name: string; province: string; province_2: string | null; is_active: boolean; verified_codes: number; fee_per_customer: number | null; phone: string | null; website: string | null; office_address: string | null; discount_description: string | null; vat_number: string | null; billing_address: string | null; notes: string | null; show_name: boolean; deal2_description: string | null; deal2_fee: number | null }[]
    total_verified_codes: number
  }
  const [orgs, setOrgs] = useState<OrgAdmin[]>([])
  const [orgsLoaded, setOrgsLoaded] = useState(false)
  const [orgLink, setOrgLink] = useState<string | null>(null)
  const [orgLinkLoading, setOrgLinkLoading] = useState(false)
  const [officeLinkMap, setOfficeLinkMap] = useState<Record<string, string>>({})
  const [officeLinkLoading, setOfficeLinkLoading] = useState<string | null>(null)
  const [editOrg, setEditOrg] = useState<OrgAdmin | null>(null)
  const [editOrgLoading, setEditOrgLoading] = useState(false)
  type OfficeEdit = OrgAdmin['offices'][number] & { orgId: string; orgHasOwnDesc: boolean; orgHasOwnBilling: boolean; orgHasDeal2: boolean; orgDeal1Name: string | null; orgDeal2Name: string | null }
  const [editOffice, setEditOffice] = useState<OfficeEdit | null>(null)
  const [editOfficeLoading, setEditOfficeLoading] = useState(false)
  const [officeDeleteLoading, setOfficeDeleteLoading] = useState<string | null>(null)
  const [orgDeleteLoading, setOrgDeleteLoading] = useState<string | null>(null)
  // Kantoor teamleden state
  const [officeTeamMembersMap, setOfficeTeamMembersMap] = useState<Record<string, { id: string; name: string; email: string; created_at: string }[]>>({})
  const [officeTeamExpandedMap, setOfficeTeamExpandedMap] = useState<Record<string, boolean>>({})
  const [officeTeamInviteLinkMap, setOfficeTeamInviteLinkMap] = useState<Record<string, string>>({})
  const [officeTeamInviteLoading, setOfficeTeamInviteLoading] = useState<string | null>(null)
  const [officeTeamDeleteLoading, setOfficeTeamDeleteLoading] = useState<string | null>(null)

  // Leads state (Opstartcheck)
  type Lead = {
    id: string; email: string; province: string; profile: string | null
    source: string | null; utm_campaign: string | null; utm_content: string | null
    marketing_consent: boolean; converted_order_id: string | null
    created_at: string; unsubscribed_at: string | null; is_converted: boolean
  }
  type LeadStats = {
    leads: Lead[]; total: number; last7: number
    perProvince: Record<string, { label: string; total: number; last7: number }>
  }
  const [leadsData, setLeadsData] = useState<LeadStats | null>(null)
  const [leadsLoaded, setLeadsLoaded] = useState(false)
  const [leadsProvinceFilter, setLeadsProvinceFilter] = useState('')
  const [leadsConsentFilter, setLeadsConsentFilter] = useState(false)

  // Influencer state
  const [influencers, setInfluencers] = useState<Influencer[]>([])
  const [influencersLoaded, setInfluencersLoaded] = useState(false)
  const [influencerLink, setInfluencerLink] = useState<string | null>(null)
  const [influencerLinkLoading, setInfluencerLinkLoading] = useState(false)
  const [editInfluencer, setEditInfluencer] = useState<Influencer | null>(null)
  const [deleteInfluencerConfirm, setDeleteInfluencerConfirm] = useState<Influencer | null>(null)
  const [deleteInfluencerLoading, setDeleteInfluencerLoading] = useState(false)

  // Nieuw service partner form
  const emptyForm = { name: '', business_name: '', email: '', province: '', service_type: '', discount_description: '', fee_per_customer: '', notes: '', vat_number: '', billing_address: '', show_name: true }
  const [form, setForm] = useState(emptyForm)

  // Nieuw product partner form
  const emptyProductForm = { business_name: '', contact_name: '', contact_email: '', service_type: '', discount_description: '', discount_code: '', partner_url: '', notes: '', show_name: true }
  const [productForm, setProductForm] = useState(emptyProductForm)

  const loadData = useCallback(async () => {
    const [pRes, oRes] = await Promise.all([
      fetch('/api/admin/partners'),
      fetch('/api/admin/orders'),
    ])
    if (pRes.status === 401 || oRes.status === 401) { router.push('/admin'); return }
    const pData = await pRes.json()
    const oData = await oRes.json()
    setPartners(pData.partners ?? [])
    setOrders(oData.orders ?? [])
    setOrderStats(oData.stats ?? { total: 0, revenue: 0 })
    setLoading(false)
  }, [router])

  useEffect(() => { loadData() }, [loadData])

  async function handleLogout() {
    await fetch('/api/admin/logout', { method: 'POST' })
    router.push('/admin')
  }

  function setField(k: string, v: string) { setForm(f => ({ ...f, [k]: v })) }

  async function handleAddPartner(e: React.FormEvent) {
    e.preventDefault()
    setFormError(''); setFormLoading(true)
    try {
      const res = await fetch('/api/admin/partners', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, fee_per_customer: parseFloat(form.fee_per_customer) || 0 }),
      })
      const data = await res.json()
      if (!res.ok) { setFormError(data.error); return }
      setShowAddForm(false); setForm(emptyForm)
      setSuccessMsg(`Partner "${data.partner.name}" aangemaakt ✓`)
      if (data.invite_url) {
        setInviteLink({ partnerId: data.partner.id, name: data.partner.name, url: data.invite_url })
      }
      setTimeout(() => setSuccessMsg(''), 8000)
      loadData()
    } catch { setFormError('Aanmaken mislukt') }
    finally { setFormLoading(false) }
  }

  async function handleToggleActive(p: Partner) {
    await fetch(`/api/admin/partners/${p.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_active: !p.is_active }),
    })
    loadData()
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault()
    if (!editPartner) return
    setFormError(''); setFormLoading(true)
    try {
      const res = await fetch(`/api/admin/partners/${editPartner.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          province: editPartner.province,
          discount_description: editPartner.discount_description,
          fee_per_customer: editPartner.fee_per_customer,
          notes: editPartner.notes,
          service_type: editPartner.service_type,
          vat_number: editPartner.vat_number,
          billing_address: editPartner.billing_address,
          website: editPartner.website,
          phone: editPartner.phone,
          office_address: editPartner.office_address,
          has_deal2: editPartner.has_deal2,
          deal1_name: editPartner.deal1_name,
          deal2_name: editPartner.deal2_name,
          deal2_description: editPartner.deal2_description,
          deal2_fee: editPartner.deal2_fee,
          show_name: editPartner.show_name,
        }),
      })
      if (!res.ok) { setFormError('Opslaan mislukt'); return }
      const result = await res.json()
      setEditPartner(null)
      setSuccessMsg(
        result.migrated != null
          ? `Partner bijgewerkt ✓ — ${result.migrated} codeboek(en) automatisch aangepast`
          : 'Partner bijgewerkt ✓'
      )
      setTimeout(() => setSuccessMsg(''), 5000)
      loadData()
    } catch { setFormError('Opslaan mislukt') }
    finally { setFormLoading(false) }
  }

  async function handleGenerateInvite(p: Partner) {
    const res = await fetch(`/api/admin/partners/${p.id}/invite`, { method: 'POST' })
    const data = await res.json()
    if (res.ok) setInviteLink({ partnerId: p.id, name: p.name, url: data.url })
  }

  async function handleDeletePartner() {
    if (!deleteConfirm) return
    setDeleteLoading(true)
    try {
      const res = await fetch(`/api/admin/partners/${deleteConfirm.id}`, { method: 'DELETE' })
      const data = await res.json()
      if (!res.ok) { alert(data.error ?? 'Verwijderen mislukt'); return }
      setDeleteConfirm(null)
      setSuccessMsg(`Partner "${deleteConfirm.business_name}" verwijderd ✓`)
      setTimeout(() => setSuccessMsg(''), 4000)
      loadData()
    } catch { alert('Verwijderen mislukt') }
    finally { setDeleteLoading(false) }
  }

  async function loadTeamMembers(partnerId: string) {
    const res = await fetch(`/api/admin/partners/${partnerId}`)
    if (res.ok) {
      const d = await res.json()
      setTeamMembersMap(m => ({ ...m, [partnerId]: d.team_members ?? [] }))
    }
  }

  async function handleGenerateTeamInvite(partnerId: string) {
    setTeamInviteLoading(partnerId)
    try {
      const res = await fetch(`/api/admin/partners/${partnerId}/team-invite`, { method: 'POST' })
      const data = await res.json()
      if (res.ok) setTeamInviteLinkMap(m => ({ ...m, [partnerId]: data.url }))
      else alert(data.error ?? 'Mislukt')
    } catch { alert('Mislukt') }
    finally { setTeamInviteLoading(null) }
  }

  async function handleDeleteTeamMember(partnerId: string, memberId: string, name: string) {
    if (!confirm(`Teamlid "${name}" verwijderen?`)) return
    setTeamDeleteLoading(memberId)
    try {
      const res = await fetch(`/api/admin/partners/${partnerId}/team/${memberId}`, { method: 'DELETE' })
      if (!res.ok) { alert('Verwijderen mislukt'); return }
      setTeamMembersMap(m => ({ ...m, [partnerId]: (m[partnerId] ?? []).filter(t => t.id !== memberId) }))
      setSuccessMsg(`Teamlid "${name}" verwijderd ✓`)
      setTimeout(() => setSuccessMsg(''), 3000)
    } catch { alert('Mislukt') }
    finally { setTeamDeleteLoading(null) }
  }

  async function loadInfluencers() {
    const res = await fetch('/api/admin/influencers')
    if (res.ok) {
      const d = await res.json()
      setInfluencers(d.influencers ?? [])
      setInfluencersLoaded(true)
    }
  }

  async function loadLeads(province?: string, consent?: boolean) {
    const params = new URLSearchParams()
    if (province) params.set('province', province)
    if (consent) params.set('consent', 'true')
    const res = await fetch(`/api/admin/leads?${params}`)
    if (res.ok) {
      const d = await res.json()
      setLeadsData(d)
      setLeadsLoaded(true)
    }
  }

  async function handleGenerateInfluencerLink() {
    setInfluencerLinkLoading(true)
    try {
      const res = await fetch('/api/admin/influencers', { method: 'POST' })
      const data = await res.json()
      if (res.ok) setInfluencerLink(data.url)
      else alert(data.error ?? 'Mislukt')
    } catch { alert('Mislukt') }
    finally { setInfluencerLinkLoading(false) }
  }

  async function handleSaveInfluencer(e: React.FormEvent) {
    e.preventDefault()
    if (!editInfluencer) return
    setFormError(''); setFormLoading(true)
    try {
      const res = await fetch(`/api/admin/influencers/${editInfluencer.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editInfluencer.name,
          email: editInfluencer.email,
          platform: editInfluencer.platform,
          social_handle: editInfluencer.social_handle,
          profile_url: editInfluencer.profile_url,
          discount_code: editInfluencer.discount_code,
          iban: editInfluencer.iban,
          iban_name: editInfluencer.iban_name,
          notes: editInfluencer.notes,
        }),
      })
      const data = await res.json()
      if (!res.ok) { setFormError(data.error ?? 'Opslaan mislukt'); return }
      setEditInfluencer(null)
      setSuccessMsg('Influencer bijgewerkt ✓')
      setTimeout(() => setSuccessMsg(''), 3000)
      loadInfluencers()
    } catch { setFormError('Opslaan mislukt') }
    finally { setFormLoading(false) }
  }

  async function handleDeactivateInfluencer() {
    if (!deleteInfluencerConfirm) return
    setDeleteInfluencerLoading(true)
    try {
      const res = await fetch(`/api/admin/influencers/${deleteInfluencerConfirm.id}`, { method: 'DELETE' })
      const data = await res.json()
      if (!res.ok) { alert(data.error ?? 'Mislukt'); return }
      setDeleteInfluencerConfirm(null)
      setSuccessMsg(`Influencer "${deleteInfluencerConfirm.name}" gedeactiveerd ✓`)
      setTimeout(() => setSuccessMsg(''), 4000)
      loadInfluencers()
    } catch { alert('Mislukt') }
    finally { setDeleteInfluencerLoading(false) }
  }

  async function handleGenerateOnboardingLink() {
    setOnboardingLoading(true)
    try {
      const res = await fetch('/api/admin/partners/onboarding-link', { method: 'POST' })
      const data = await res.json()
      if (res.ok) setOnboardingLink(data.url)
      else alert(data.error ?? 'Mislukt')
    } catch { alert('Mislukt') }
    finally { setOnboardingLoading(false) }
  }

  async function loadOrgs() {
    const res = await fetch('/api/admin/organizations')
    if (res.ok) {
      const d = await res.json()
      setOrgs(d.organizations ?? [])
      setOrgsLoaded(true)
    }
  }

  async function handleGenerateOrgLink() {
    setOrgLinkLoading(true)
    try {
      const res = await fetch('/api/admin/organizations', { method: 'POST' })
      const data = await res.json()
      if (res.ok) setOrgLink(data.url)
      else alert(data.error ?? 'Mislukt')
    } catch { alert('Mislukt') }
    finally { setOrgLinkLoading(false) }
  }

  async function handleGenerateOfficeLink(orgId: string) {
    setOfficeLinkLoading(orgId)
    try {
      const res = await fetch(`/api/admin/organizations/${orgId}/office-link`, { method: 'POST' })
      const data = await res.json()
      if (res.ok) setOfficeLinkMap(m => ({ ...m, [orgId]: data.url }))
      else alert(data.error ?? 'Mislukt')
    } catch { alert('Mislukt') }
    finally { setOfficeLinkLoading(null) }
  }

  async function handleSaveOffice() {
    if (!editOffice) return
    setEditOfficeLoading(true)
    try {
      const res = await fetch(`/api/admin/organizations/${editOffice.orgId}/offices/${editOffice.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editOffice.name,
          business_name: editOffice.business_name,
          email: editOffice.email,
          province: editOffice.province,
          province_2: editOffice.province_2 || null,
          phone: editOffice.phone,
          website: editOffice.website,
          office_address: editOffice.office_address,
          discount_description: editOffice.discount_description,
          fee_per_customer: editOffice.fee_per_customer,
          vat_number: editOffice.vat_number,
          billing_address: editOffice.billing_address,
          notes: editOffice.notes,
          is_active: editOffice.is_active,
          show_name: editOffice.show_name,
          deal2_description: editOffice.deal2_description,
          deal2_fee: editOffice.deal2_fee,
        }),
      })
      if (!res.ok) { alert('Opslaan mislukt'); return }
      setOrgs(prev => prev.map(o => ({
        ...o,
        offices: o.offices.map(off => off.id === editOffice.id ? { ...editOffice } : off),
      })))
      setSuccessMsg('Kantoor opgeslagen ✓')
      setTimeout(() => setSuccessMsg(''), 3000)
      setEditOffice(null)
    } catch { alert('Mislukt') }
    finally { setEditOfficeLoading(false) }
  }

  async function handleDeleteOffice(orgId: string, officeId: string, officeName: string) {
    if (!confirm(`Kantoor "${officeName}" verwijderen?`)) return
    setOfficeDeleteLoading(officeId)
    try {
      const res = await fetch(`/api/admin/organizations/${orgId}/offices/${officeId}`, { method: 'DELETE' })
      if (!res.ok) { alert('Verwijderen mislukt'); return }
      setOrgs(prev => prev.map(o => o.id === orgId
        ? { ...o, offices: o.offices.filter(off => off.id !== officeId) }
        : o
      ))
      setSuccessMsg(`Kantoor "${officeName}" verwijderd ✓`)
      setTimeout(() => setSuccessMsg(''), 3000)
    } catch { alert('Mislukt') }
    finally { setOfficeDeleteLoading(null) }
  }

  async function handleDeleteOrg(org: OrgAdmin) {
    if (!confirm(`Organisatie "${org.business_name}" en alle ${org.offices.length} kantoren permanent verwijderen?`)) return
    setOrgDeleteLoading(org.id)
    try {
      const res = await fetch(`/api/admin/organizations/${org.id}`, { method: 'DELETE' })
      if (!res.ok) { alert('Verwijderen mislukt'); return }
      setOrgs(prev => prev.filter(o => o.id !== org.id))
      setSuccessMsg(`Organisatie "${org.business_name}" verwijderd ✓`)
      setTimeout(() => setSuccessMsg(''), 3000)
    } catch { alert('Mislukt') }
    finally { setOrgDeleteLoading(null) }
  }

  async function loadOfficeTeamMembers(orgId: string, officeId: string) {
    const res = await fetch(`/api/admin/organizations/${orgId}/offices/${officeId}`)
    if (res.ok) {
      const d = await res.json()
      setOfficeTeamMembersMap(m => ({ ...m, [officeId]: d.team_members ?? [] }))
    }
  }

  async function handleGenerateOfficeTeamInvite(orgId: string, officeId: string) {
    setOfficeTeamInviteLoading(officeId)
    try {
      const res = await fetch(`/api/admin/organizations/${orgId}/offices/${officeId}/team-invite`, { method: 'POST' })
      const data = await res.json()
      if (res.ok) setOfficeTeamInviteLinkMap(m => ({ ...m, [officeId]: data.url }))
      else alert(data.error ?? 'Mislukt')
    } catch { alert('Mislukt') }
    finally { setOfficeTeamInviteLoading(null) }
  }

  async function handleDeleteOfficeTeamMember(orgId: string, officeId: string, memberId: string, name: string) {
    if (!confirm(`Teamlid "${name}" verwijderen?`)) return
    setOfficeTeamDeleteLoading(memberId)
    try {
      const res = await fetch(`/api/admin/organizations/${orgId}/offices/${officeId}/team/${memberId}`, { method: 'DELETE' })
      if (!res.ok) { alert('Verwijderen mislukt'); return }
      setOfficeTeamMembersMap(m => ({ ...m, [officeId]: (m[officeId] ?? []).filter(t => t.id !== memberId) }))
      setSuccessMsg(`Teamlid "${name}" verwijderd ✓`)
      setTimeout(() => setSuccessMsg(''), 3000)
    } catch { alert('Mislukt') }
    finally { setOfficeTeamDeleteLoading(null) }
  }

  async function handleToggleOrgActive(org: OrgAdmin) {
    await fetch(`/api/admin/organizations/${org.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_active: !org.is_active }),
    })
    loadOrgs()
  }

  async function handleSaveOrg(e: React.FormEvent) {
    e.preventDefault()
    if (!editOrg) return
    setEditOrgLoading(true)
    try {
      const res = await fetch(`/api/admin/organizations/${editOrg.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          notes: editOrg.notes,
          fee_per_customer: editOrg.fee_per_customer,
          vat_number: editOrg.vat_number,
          billing_address: editOrg.billing_address,
          bundle_invoicing: editOrg.bundle_invoicing,
          discount_description: editOrg.discount_description,
          is_active: editOrg.is_active,
          show_name: editOrg.show_name,
          has_deal2: editOrg.has_deal2,
          deal1_name: editOrg.deal1_name,
          deal2_name: editOrg.deal2_name,
          deal2_description: editOrg.deal2_description,
          deal2_fee: editOrg.deal2_fee,
        }),
      })
      if (!res.ok) { alert('Opslaan mislukt'); return }
      setEditOrg(null)
      setSuccessMsg('Organisatie bijgewerkt ✓')
      setTimeout(() => setSuccessMsg(''), 3000)
      loadOrgs()
    } catch { alert('Opslaan mislukt') }
    finally { setEditOrgLoading(false) }
  }

  async function handleAddProductPartner(e: React.FormEvent) {
    e.preventDefault()
    setFormError(''); setFormLoading(true)
    try {
      const res = await fetch('/api/admin/partners', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          partner_type: 'product',
          name: productForm.contact_name,
          business_name: productForm.business_name,
          email: productForm.contact_email,
          province: 'VLA',
          service_type: productForm.service_type,
          discount_description: productForm.discount_description,
          discount_code: productForm.discount_code || undefined,
          partner_url: productForm.partner_url || undefined,
          show_name: productForm.show_name,
          fee_per_customer: 0,
          notes: productForm.notes || undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok) { setFormError(data.error); return }
      setShowAddProductForm(false)
      setProductForm(emptyProductForm)
      setSuccessMsg(`Product partner "${data.partner.business_name}" aangemaakt ✓`)
      setTimeout(() => setSuccessMsg(''), 4000)
      loadData()
    } catch { setFormError('Aanmaken mislukt') }
    finally { setFormLoading(false) }
  }

  async function handleSaveOrder(e: React.FormEvent) {
    e.preventDefault()
    if (!editOrder) return
    setEditOrderError(''); setEditOrderLoading(true)
    try {
      const amount_cents = Math.round(parseFloat(editOrder.amount_euros.replace(',', '.')) * 100)
      if (isNaN(amount_cents) || amount_cents < 0) { setEditOrderError('Ongeldig bedrag'); return }
      const res = await fetch(`/api/admin/orders/${editOrder.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: editOrder.status, amount_cents }),
      })
      if (!res.ok) { setEditOrderError('Opslaan mislukt'); return }
      setEditOrder(null)
      setSuccessMsg('Bestelling bijgewerkt ✓')
      setTimeout(() => setSuccessMsg(''), 3000)
      loadData()
    } catch { setEditOrderError('Opslaan mislukt') }
    finally { setEditOrderLoading(false) }
  }

  async function downloadInvoice(orderId: string) {
    const res = await fetch(`/api/admin/orders/${orderId}/invoice`)
    if (!res.ok) { alert('Factuur niet gevonden. Mogelijk is deze bestelling van voor de factuur-functie.'); return }
    const { url } = await res.json()
    window.open(url, '_blank')
  }

  // UI helpers
  const tabStyle = (t: string): React.CSSProperties => ({
    padding: '10px 20px', border: 'none', borderRadius: 8, fontSize: 14, fontWeight: 600,
    cursor: 'pointer', fontFamily: 'inherit',
    background: tab === t ? '#2A3D2E' : 'transparent',
    color: tab === t ? '#fff' : '#6E6B62',
  })

  if (loading) return (
    <div style={{ minHeight: '100vh', background: '#F1ECE0', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <p style={{ color: '#6E6B62' }}>Laden…</p>
    </div>
  )

  const paidOrders = orders.filter(o => o.status === 'paid')

  return (
    <div style={{ minHeight: '100vh', background: '#F1ECE0', fontFamily: '"Bricolage Grotesque", system-ui, sans-serif' }}>

      {/* Header */}
      <header style={{ background: '#1C2A20', padding: '0 clamp(20px,4vw,56px)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 64 }}>
        <span style={{ fontFamily: 'Georgia, serif', fontSize: 18, color: '#fff', fontWeight: 700 }}>
          start<span style={{ color: '#E8D08A' }}>thuisverpleging</span>
          <span style={{ fontSize: 12, color: '#8A9588', fontFamily: 'system-ui', fontWeight: 400, marginLeft: 10 }}>Admin</span>
        </span>
        <button onClick={handleLogout} style={{ background: 'transparent', border: '1px solid #8A9588', color: '#D8D0C0', borderRadius: 6, padding: '6px 14px', fontSize: 13, cursor: 'pointer', fontFamily: 'inherit' }}>
          Uitloggen
        </button>
      </header>

      <main style={{ maxWidth: 1200, margin: '0 auto', padding: '36px clamp(20px,4vw,56px)' }}>

        {/* Succesmelding */}
        {successMsg && (
          <div style={{ background: '#E8F5E9', border: '1px solid #A5D6A7', borderRadius: 8, padding: '12px 18px', color: '#2A3D2E', fontSize: 14, fontWeight: 600, marginBottom: 12 }}>
            {successMsg}
          </div>
        )}

        {/* Uitnodigingslink (wachtwoord veranderen) */}
        {inviteLink && (
          <div style={{ background: '#FBF8F2', border: '2px solid #2A3D2E', borderRadius: 12, padding: '20px 24px', marginBottom: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
              <p style={{ fontWeight: 700, fontSize: 14, color: '#1A1A17', margin: 0 }}>
                Wachtwoord-link voor {inviteLink.name} <span style={{ fontWeight: 400, color: '#6E6B62', fontSize: 12 }}>(7 dagen geldig)</span>
              </p>
              <button onClick={() => setInviteLink(null)} style={{ background: 'none', border: 'none', color: '#6E6B62', fontSize: 18, cursor: 'pointer', lineHeight: 1, padding: 0 }}>✕</button>
            </div>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <code style={{ background: '#F1ECE0', border: '1px solid #D8D0C0', borderRadius: 6, padding: '8px 12px', fontSize: 12, flex: 1, minWidth: 0, wordBreak: 'break-all', color: '#3A3A33' }}>
                {inviteLink.url}
              </code>
              <button
                onClick={() => navigator.clipboard.writeText(inviteLink.url).then(() => { const b = document.getElementById('copy-btn'); if (b) { b.textContent = 'Gekopieerd ✓'; setTimeout(() => { if (b) b.textContent = 'Kopieer link' }, 2000) } })}
                id="copy-btn"
                style={{ background: '#2A3D2E', color: '#fff', border: 'none', borderRadius: 8, padding: '9px 16px', fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap' }}
              >
                Kopieer link
              </button>
            </div>
            <p style={{ fontSize: 12, color: '#6E6B62', marginTop: 10, marginBottom: 0 }}>
              Stuur deze link naar de partner. Via de link stellen zij een nieuw wachtwoord in.
            </p>
          </div>
        )}

        {/* Onboarding link */}
        {onboardingLink && (
          <div style={{ background: '#FBF8F2', border: '2px solid #B65436', borderRadius: 12, padding: '20px 24px', marginBottom: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
              <p style={{ fontWeight: 700, fontSize: 14, color: '#1A1A17', margin: 0 }}>
                Onboarding link — nieuwe partner <span style={{ fontWeight: 400, color: '#6E6B62', fontSize: 12 }}>(7 dagen geldig · eenmalig bruikbaar)</span>
              </p>
              <button onClick={() => setOnboardingLink(null)} style={{ background: 'none', border: 'none', color: '#6E6B62', fontSize: 18, cursor: 'pointer', lineHeight: 1, padding: 0 }}>✕</button>
            </div>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <code style={{ background: '#F1ECE0', border: '1px solid #D8D0C0', borderRadius: 6, padding: '8px 12px', fontSize: 12, flex: 1, minWidth: 0, wordBreak: 'break-all', color: '#3A3A33' }}>
                {onboardingLink}
              </code>
              <button
                onClick={() => navigator.clipboard.writeText(onboardingLink).then(() => { const b = document.getElementById('copy-onb-btn'); if (b) { b.textContent = 'Gekopieerd ✓'; setTimeout(() => { if (b) b.textContent = 'Kopieer link' }, 2000) } })}
                id="copy-onb-btn"
                style={{ background: '#B65436', color: '#fff', border: 'none', borderRadius: 8, padding: '9px 16px', fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap' }}
              >
                Kopieer link
              </button>
            </div>
            <p style={{ fontSize: 12, color: '#6E6B62', marginTop: 10, marginBottom: 0 }}>
              Kopieer en plak deze link in jouw eigen e-mail. De partner vult zelf alle gegevens in en stelt meteen een wachtwoord in. Na gebruik is de link ongeldig.
            </p>
          </div>
        )}

        {/* Snelle stats */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(160px,1fr))', gap: 14, marginBottom: 32 }}>
          {[
            { label: 'Betalende klanten', value: orderStats.total, color: '#2A3D2E' },
            { label: 'Totale omzet', value: `€ ${orderStats.revenue.toFixed(2).replace('.', ',')}`, color: '#B65436' },
            { label: `Omzet ${new Date().toLocaleDateString('nl-BE', { month: 'long' })}`, value: `€ ${orderStats.revenueThisMonth.toFixed(2).replace('.', ',')}`, color: '#2A3D2E' },
            { label: `Omzet ${new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1).toLocaleDateString('nl-BE', { month: 'long' })}`, value: `€ ${orderStats.revenueLastMonth.toFixed(2).replace('.', ',')}`, color: '#6E6B62' },
            { label: 'PDF nog te sturen', value: orderStats.pdfPending, color: orderStats.pdfPending > 0 ? '#B65436' : '#2A3D2E' },
            { label: 'Geverifieerde codes', value: partners.reduce((a, p) => a + p.verified_codes, 0), color: '#6E6B62' },
          ].map(s => (
            <div key={s.label} style={{ background: '#FBF8F2', border: '1px solid #D8D0C0', borderRadius: 12, padding: '18px 20px' }}>
              <div style={{ fontSize: 28, fontWeight: 700, color: s.color, fontFamily: 'Georgia, serif' }}>{s.value}</div>
              <div style={{ fontSize: 12, color: '#6E6B62', marginTop: 2 }}>{s.label}</div>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 28, background: '#FBF8F2', border: '1px solid #D8D0C0', borderRadius: 10, padding: 6, width: 'fit-content', flexWrap: 'wrap' }}>
          <button style={tabStyle('partners')} onClick={() => setTab('partners')}>Partners ({partners.length})</button>
          <button style={tabStyle('orders')} onClick={() => setTab('orders')}>Bestellingen ({paidOrders.length})</button>
          <button style={tabStyle('invoicing')} onClick={() => setTab('invoicing')}>Facturatie</button>
          <button style={tabStyle('emails')} onClick={() => {
            setTab('emails')
            if (!emailStats) {
              fetch('/api/admin/export-emails?format=json')
                .then(r => r.json())
                .then(d => setEmailStats(d))
            }
          }}>E-maillijst</button>
          <button style={{ ...tabStyle('influencers'), position: 'relative' }} onClick={() => {
            setTab('influencers')
            if (!influencersLoaded) loadInfluencers()
          }}>
            Influencers
            {influencers.length > 0 && (
              <span style={{ marginLeft: 6, background: '#E8D08A', color: '#2A3D2E', borderRadius: 10, fontSize: 11, fontWeight: 700, padding: '1px 7px' }}>
                {influencers.length}
              </span>
            )}
          </button>
          <button style={tabStyle('organizations')} onClick={() => {
            setTab('organizations')
            if (!orgsLoaded) loadOrgs()
          }}>
            Organisaties
            {orgs.length > 0 && (
              <span style={{ marginLeft: 6, background: '#EEF0FD', color: '#3949AB', borderRadius: 10, fontSize: 11, fontWeight: 700, padding: '1px 7px' }}>
                {orgs.length}
              </span>
            )}
          </button>
          <button style={tabStyle('leads')} onClick={() => {
            setTab('leads')
            if (!leadsLoaded) loadLeads()
          }}>
            Leads
            {leadsData && (
              <span style={{ marginLeft: 6, background: '#FEF3E2', color: '#B65436', borderRadius: 10, fontSize: 11, fontWeight: 700, padding: '1px 7px' }}>
                {leadsData.total}
              </span>
            )}
          </button>
          <button style={tabStyle('affiliate')} onClick={() => setTab('affiliate')}>Voordeellijst</button>
        </div>

        {/* ── TAB: VOORDEELLIJST ── */}
        {tab === 'affiliate' && <AffiliateTab />}

        {/* ── TAB: PARTNERS ── */}
        {tab === 'partners' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
              <h2 style={{ fontFamily: 'Georgia, serif', fontSize: 22, color: '#1A1A17', margin: 0 }}>Partners</h2>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  onClick={handleGenerateOnboardingLink}
                  disabled={onboardingLoading}
                  style={{ background: '#FBF8F2', color: '#2A3D2E', border: '1.5px solid #2A3D2E', borderRadius: 8, padding: '9px 16px', fontSize: 13, fontWeight: 600, cursor: onboardingLoading ? 'not-allowed' : 'pointer', fontFamily: 'inherit' }}
                >
                  {onboardingLoading ? '…' : '🔗 Onboarding link'}
                </button>
                <button
                  onClick={() => { setShowAddProductForm(!showAddProductForm); setShowAddForm(false); setFormError('') }}
                  style={{ background: '#FBF8F2', color: '#B65436', border: '1.5px solid #B65436', borderRadius: 8, padding: '9px 16px', fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}
                >
                  {showAddProductForm ? '✕ Annuleer' : '+ Product partner'}
                </button>
                <button
                  onClick={() => { setShowAddForm(!showAddForm); setShowAddProductForm(false); setForm(emptyForm); setFormError('') }}
                  style={{ background: '#2A3D2E', color: '#fff', border: 'none', borderRadius: 8, padding: '9px 16px', fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}
                >
                  {showAddForm ? '✕ Annuleer' : '+ Service partner'}
                </button>
              </div>
            </div>

            {/* Formulier: nieuwe partner */}
            {showAddForm && (
              <div style={{ background: '#FBF8F2', border: '2px solid #2A3D2E', borderRadius: 16, padding: '28px', marginBottom: 28 }}>
                <h3 style={{ fontFamily: 'Georgia, serif', fontSize: 18, color: '#1A1A17', marginBottom: 20 }}>Nieuwe partner toevoegen</h3>
                <form onSubmit={handleAddPartner}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 20px' }}>
                    {[
                      { label: 'Naam contactpersoon', key: 'name', placeholder: 'Jan Janssen', req: true },
                      { label: 'Bedrijfsnaam', key: 'business_name', placeholder: 'Janssen Boekhouding', req: true },
                      { label: 'E-mailadres (login)', key: 'email', placeholder: 'jan@janssen.be', type: 'email', req: true },
                      { label: 'Type dienst', key: 'service_type', placeholder: 'Boekhouder / Verzekeringsmakelaar / …', req: true },
                      { label: 'Facturatiebedrag per klant (€)', key: 'fee_per_customer', placeholder: '25', type: 'number', req: true },
                      { label: 'Ondernemings- / BTW-nummer', key: 'vat_number', placeholder: 'BE0123.456.789', req: false },
                      { label: 'Facturatieadres', key: 'billing_address', placeholder: 'Kerkstraat 1, 3500 Hasselt', req: false },
                    ].map(f => (
                      <div key={f.key}>
                        <label style={labelStyle}>{f.label}{!f.req && <span style={{ color: '#9E9B91', fontWeight: 400, textTransform: 'none', letterSpacing: 0 }}> (optioneel)</span>}</label>
                        <input type={f.type ?? 'text'} value={form[f.key as keyof typeof form] as string} onChange={e => setField(f.key, e.target.value)} placeholder={f.placeholder} required={f.req} style={inputStyle} />
                      </div>
                    ))}
                    <div>
                      <label style={labelStyle}>Provincie</label>
                      <select value={form.province} onChange={e => setField('province', e.target.value)} required style={{ ...inputStyle }}>
                        <option value="">— Kies provincie —</option>
                        {Object.entries(PROVINCES).filter(([k]) => k !== 'VLA').map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                        <option value="VLA">Vlaanderen — alle provincies</option>
                      </select>
                    </div>
                    <div>
                      <label style={labelStyle}>Interne notities</label>
                      <input type="text" value={form.notes} onChange={e => setField('notes', e.target.value)} placeholder="Optioneel" style={inputStyle} />
                    </div>
                  </div>
                  <div>
                    <label style={labelStyle}>Wat biedt deze partner aan klanten? (staat in de codebook PDF)</label>
                    <textarea value={form.discount_description} onChange={e => setField('discount_description', e.target.value)} required rows={3} placeholder="Bv. Gratis eerste gesprek van 30 min + 10% korting op boekhouding voor starters" style={{ ...inputStyle, resize: 'vertical' } as React.CSSProperties} />
                  </div>
                  {formError && <p style={{ color: '#B65436', fontSize: 14, marginBottom: 12 }}>{formError}</p>}
                  <button type="submit" disabled={formLoading} style={{ background: formLoading ? '#8A9588' : '#2A3D2E', color: '#fff', border: 'none', borderRadius: 8, padding: '11px 24px', fontSize: 14, fontWeight: 600, cursor: formLoading ? 'not-allowed' : 'pointer', fontFamily: 'inherit' }}>
                    {formLoading ? 'Opslaan…' : 'Partner aanmaken →'}
                  </button>
                </form>
              </div>
            )}

            {/* Formulier: product partner */}
            {showAddProductForm && (
              <div style={{ background: '#FBF8F2', border: '2px solid #B65436', borderRadius: 16, padding: '28px', marginBottom: 28 }}>
                <h3 style={{ fontFamily: 'Georgia, serif', fontSize: 18, color: '#1A1A17', marginBottom: 8 }}>Product partner toevoegen</h3>
                <p style={{ fontSize: 13, color: '#6E6B62', marginBottom: 20 }}>
                  Product partners verschijnen in elk codeboek met een vaste kortingscode. Geen login, geen unieke codes per klant.
                </p>
                <form onSubmit={handleAddProductPartner}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 20px' }}>
                    <div>
                      <label style={labelStyle}>Bedrijfsnaam</label>
                      <input type="text" required value={productForm.business_name} onChange={e => setProductForm(f => ({ ...f, business_name: e.target.value }))} placeholder="Medishop BV" style={inputStyle} />
                    </div>
                    <div>
                      <label style={labelStyle}>Kortingscode <span style={{ color: '#8A9588', fontWeight: 400 }}>(optioneel)</span></label>
                      <input type="text" value={productForm.discount_code} onChange={e => setProductForm(f => ({ ...f, discount_code: e.target.value.toUpperCase() }))} placeholder="MEDISHOP10 — leeglaten als partner een link geeft" style={{ ...inputStyle, fontFamily: 'monospace', letterSpacing: 1 }} />
                    </div>
                    <div>
                      <label style={labelStyle}>Naam contactpersoon</label>
                      <input type="text" required value={productForm.contact_name} onChange={e => setProductForm(f => ({ ...f, contact_name: e.target.value }))} placeholder="Jan Janssen" style={inputStyle} />
                    </div>
                    <div>
                      <label style={labelStyle}>E-mail contactpersoon</label>
                      <input type="email" required value={productForm.contact_email} onChange={e => setProductForm(f => ({ ...f, contact_email: e.target.value }))} placeholder="jan@medishop.be" style={inputStyle} />
                    </div>
                    <div>
                      <label style={labelStyle}>Productcategorie</label>
                      <input type="text" required value={productForm.service_type} onChange={e => setProductForm(f => ({ ...f, service_type: e.target.value }))} placeholder="Medisch materiaal / Verpleegkundig materiaal / …" style={inputStyle} />
                    </div>
                    <div>
                      <label style={labelStyle}>Partner URL <span style={{ color: '#8A9588', fontWeight: 400 }}>(optioneel — alternatief voor kortingscode)</span></label>
                      <input type="url" value={productForm.partner_url} onChange={e => setProductForm(f => ({ ...f, partner_url: e.target.value }))} placeholder="https://shop.medishop.be/thuisverpleging" style={inputStyle} />
                    </div>
                    <div>
                      <label style={labelStyle}>Interne notities</label>
                      <input type="text" value={productForm.notes} onChange={e => setProductForm(f => ({ ...f, notes: e.target.value }))} placeholder="Optioneel" style={inputStyle} />
                    </div>
                  </div>
                  <div>
                    <label style={labelStyle}>Wat krijgen klanten? (staat in het codeboek)</label>
                    <textarea required rows={2} value={productForm.discount_description} onChange={e => setProductForm(f => ({ ...f, discount_description: e.target.value }))} placeholder="Bv. 10% korting op alle verpleegkundige materialen via kortingscode MEDISHOP10" style={{ ...inputStyle, resize: 'vertical' } as React.CSSProperties} />
                  </div>
                  <div style={{ margin: '8px 0 12px', display: 'flex', alignItems: 'center', gap: 10 }}>
                    <input
                      type="checkbox"
                      id="product-show-name"
                      checked={productForm.show_name}
                      onChange={e => setProductForm(f => ({ ...f, show_name: e.target.checked }))}
                      style={{ width: 16, height: 16, accentColor: '#2A3D2E', cursor: 'pointer' }}
                    />
                    <label htmlFor="product-show-name" style={{ fontSize: 13, color: '#1A1A17', fontWeight: 600, cursor: 'pointer' }}>
                      Naam contactpersoon vermelden in codeboek
                    </label>
                  </div>
                  {formError && <p style={{ color: '#B65436', fontSize: 14, marginBottom: 12 }}>{formError}</p>}
                  <button type="submit" disabled={formLoading} style={{ background: formLoading ? '#8A9588' : '#B65436', color: '#fff', border: 'none', borderRadius: 8, padding: '11px 24px', fontSize: 14, fontWeight: 600, cursor: formLoading ? 'not-allowed' : 'pointer', fontFamily: 'inherit' }}>
                    {formLoading ? 'Opslaan…' : 'Product partner aanmaken →'}
                  </button>
                </form>
              </div>
            )}

            {/* Partnerlijst */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {partners.length === 0 && (
                <div style={{ background: '#FBF8F2', border: '1px solid #D8D0C0', borderRadius: 12, padding: '32px', textAlign: 'center', color: '#6E6B62' }}>
                  Nog geen partners. Klik op &ldquo;Partner toevoegen&rdquo; om te beginnen.
                </div>
              )}
              {partners.map(p => (
                <div key={p.id} style={{ background: '#FBF8F2', border: '1px solid #D8D0C0', borderRadius: 12, padding: '20px 24px' }}>
                  {editPartner?.id === p.id ? (
                    // Edit mode
                    <form onSubmit={handleSaveEdit}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
                        <strong style={{ fontSize: 16 }}>{p.name} — {p.business_name}</strong>
                        <button type="button" onClick={() => setEditPartner(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#6E6B62', fontSize: 20 }}>✕</button>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 20px' }}>
                        <div>
                          <label style={labelStyle}>Type dienst</label>
                          <input value={editPartner.service_type} onChange={e => setEditPartner({ ...editPartner, service_type: e.target.value })} style={inputStyle} />
                        </div>
                        <div>
                          <label style={labelStyle}>Facturatiebedrag per klant (€)</label>
                          <input type="number" value={editPartner.fee_per_customer} onChange={e => setEditPartner({ ...editPartner, fee_per_customer: parseFloat(e.target.value) })} style={inputStyle} />
                        </div>
                      </div>
                      {editPartner.partner_type === 'service' && (
                        <div>
                          <label style={labelStyle}>Provincie</label>
                          <select
                            value={editPartner.province}
                            onChange={e => setEditPartner({ ...editPartner, province: e.target.value })}
                            style={inputStyle}
                          >
                            {Object.entries(PROVINCES).map(([k, v]) => (
                              <option key={k} value={k}>{v}</option>
                            ))}
                          </select>
                          {editPartner.province !== partners.find(p => p.id === editPartner.id)?.province && (
                            <p style={{ fontSize: 12, color: '#B65436', margin: '-8px 0 12px', lineHeight: 1.5 }}>
                              ⚠️ Provinciewijziging: codeboeken van bestaande klanten worden automatisch bijgewerkt na opslaan.
                            </p>
                          )}
                        </div>
                      )}
                      <div>
                        <label style={labelStyle}>Aanbod voor klanten</label>
                        <textarea value={editPartner.discount_description} onChange={e => setEditPartner({ ...editPartner, discount_description: e.target.value })} rows={2} style={{ ...inputStyle, resize: 'vertical' } as React.CSSProperties} />
                      </div>
                      <div>
                        <label style={labelStyle}>Interne notities</label>
                        <input value={editPartner.notes ?? ''} onChange={e => setEditPartner({ ...editPartner, notes: e.target.value })} style={inputStyle} />
                      </div>
                      <div>
                        <label style={labelStyle}>Ondernemings- / BTW-nummer</label>
                        <input value={editPartner.vat_number ?? ''} onChange={e => setEditPartner({ ...editPartner, vat_number: e.target.value })} placeholder="BE0123.456.789" style={inputStyle} />
                      </div>
                      <div>
                        <label style={labelStyle}>Facturatieadres</label>
                        <input value={editPartner.billing_address ?? ''} onChange={e => setEditPartner({ ...editPartner, billing_address: e.target.value })} placeholder="Kerkstraat 1, 3500 Hasselt" style={inputStyle} />
                      </div>
                      <div style={{ borderTop: '1px solid #D8D0C0', paddingTop: 14, marginTop: 4, marginBottom: 4 }}>
                        <p style={{ fontSize: 11, fontWeight: 700, color: '#2A3D2E', textTransform: 'uppercase', letterSpacing: 1, margin: '0 0 12px' }}>Info voor kopers (zichtbaar in codeboek)</p>
                      </div>
                      <div>
                        <label style={labelStyle}>Website</label>
                        <input value={editPartner.website ?? ''} onChange={e => setEditPartner({ ...editPartner, website: e.target.value })} placeholder="https://www.jouwbedrijf.be" style={inputStyle} />
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 20px' }}>
                        <div>
                          <label style={labelStyle}>Telefoon kantoor</label>
                          <input value={editPartner.phone ?? ''} onChange={e => setEditPartner({ ...editPartner, phone: e.target.value })} placeholder="+32 11 00 00 00" style={inputStyle} />
                        </div>
                        <div>
                          <label style={labelStyle}>Adres kantoor</label>
                          <input value={editPartner.office_address ?? ''} onChange={e => setEditPartner({ ...editPartner, office_address: e.target.value })} placeholder="Kerkstraat 1, 3500 Hasselt" style={inputStyle} />
                        </div>
                      </div>
                      {/* Deal2 sectie (alleen service partners) */}
                      {editPartner.partner_type === 'service' && (
                        <div style={{ borderTop: '1px solid #D8D0C0', paddingTop: 14, marginTop: 4 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                            <input
                              type="checkbox"
                              id={`has_deal2_${editPartner.id}`}
                              checked={editPartner.has_deal2}
                              onChange={e => setEditPartner({ ...editPartner, has_deal2: e.target.checked })}
                              style={{ width: 16, height: 16, accentColor: '#2A3D2E', cursor: 'pointer' }}
                            />
                            <label htmlFor={`has_deal2_${editPartner.id}`} style={{ fontSize: 13, fontWeight: 600, color: '#1A1A17', cursor: 'pointer' }}>
                              Twee deals actief
                            </label>
                          </div>
                          {editPartner.has_deal2 && (
                            <div style={{ background: '#F1ECE0', borderRadius: 8, padding: '14px', marginBottom: 12 }}>
                              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 20px' }}>
                                <div>
                                  <label style={labelStyle}>Naam deal 1</label>
                                  <input value={editPartner.deal1_name ?? ''} onChange={e => setEditPartner({ ...editPartner, deal1_name: e.target.value })} placeholder="Eenmanszaak" style={inputStyle} />
                                </div>
                                <div>
                                  <label style={labelStyle}>Naam deal 2</label>
                                  <input value={editPartner.deal2_name ?? ''} onChange={e => setEditPartner({ ...editPartner, deal2_name: e.target.value })} placeholder="Vennootschap" style={inputStyle} />
                                </div>
                              </div>
                              <div>
                                <label style={labelStyle}>Aanbod deal 2 (tekst in codeboek)</label>
                                <textarea value={editPartner.deal2_description ?? ''} onChange={e => setEditPartner({ ...editPartner, deal2_description: e.target.value })} rows={2} style={{ ...inputStyle, resize: 'vertical' } as React.CSSProperties} />
                              </div>
                              <div>
                                <label style={labelStyle}>Vergoeding deal 2 per klant (€)</label>
                                <input type="number" min={0} step="0.01" value={editPartner.deal2_fee ?? ''} onChange={e => setEditPartner({ ...editPartner, deal2_fee: parseFloat(e.target.value) || null })} style={inputStyle} />
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                      <div style={{ borderTop: '1px solid #D8D0C0', paddingTop: 14, marginTop: 4 }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', marginBottom: 12 }}>
                          <input
                            type="checkbox"
                            checked={editPartner.show_name ?? true}
                            onChange={e => setEditPartner({ ...editPartner, show_name: e.target.checked })}
                            style={{ width: 16, height: 16, accentColor: '#2A3D2E', cursor: 'pointer' }}
                          />
                          <span style={{ fontSize: 13, color: '#1A1A17', fontWeight: 600 }}>Naam contactpersoon vermelden in codeboek</span>
                        </label>
                        <p style={{ fontSize: 13, color: '#6E6B62', margin: 0 }}>
                          Wachtwoord resetten? Sla eerst op, klik dan op <strong>&ldquo;Uitnodigingslink&rdquo;</strong> op de partnerkaart — de partner stelt zelf een nieuw wachtwoord in via de link.
                        </p>
                      </div>
                      {formError && <p style={{ color: '#B65436', fontSize: 13 }}>{formError}</p>}
                      <button type="submit" disabled={formLoading} style={{ background: '#2A3D2E', color: '#fff', border: 'none', borderRadius: 8, padding: '9px 20px', fontSize: 14, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
                        {formLoading ? 'Opslaan…' : 'Opslaan ✓'}
                      </button>
                    </form>
                  ) : (
                    // Weergave mode
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
                      <div style={{ flex: 1, minWidth: 260 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4, flexWrap: 'wrap' }}>
                          <strong style={{ fontSize: 15, color: '#1A1A17' }}>{p.name}</strong>
                          <span style={{ color: '#6E6B62', fontSize: 14 }}>— {p.business_name}</span>
                          <Pill active={p.is_active} />
                          {p.partner_type === 'product' ? (
                            <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: 20, fontSize: 11, fontWeight: 600, background: '#FEF3E2', color: '#B65436', border: '1px solid #F5C6C0' }}>Product partner</span>
                          ) : (
                            <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: 20, fontSize: 11, fontWeight: 600, background: '#E8F5E9', color: '#2A3D2E', border: '1px solid #A5D6A7' }}>Service partner</span>
                          )}
                          {p.has_deal2 && (
                            <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: 20, fontSize: 11, fontWeight: 600, background: '#EEF0FD', color: '#3949AB', border: '1px solid #C5CAE9' }}>
                              2 deals: {p.deal1_name || 'Deal 1'} / {p.deal2_name || 'Deal 2'}
                            </span>
                          )}
                        </div>
                        {p.partner_type === 'product' ? (
                          <>
                            <div style={{ fontSize: 13, color: '#6E6B62', marginBottom: 4 }}>
                              {p.service_type} · {p.email}
                            </div>
                            <div style={{ fontSize: 13, color: '#3A3A33', marginBottom: 4 }}>
                              Aanbod: {p.discount_description}
                            </div>
                            {p.discount_code && (
                              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: '#B65436', borderRadius: 6, padding: '4px 10px' }}>
                                <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.75)', textTransform: 'uppercase', letterSpacing: 0.5 }}>Kortingscode:</span>
                                <span style={{ fontFamily: 'monospace', fontSize: 13, fontWeight: 700, color: '#fff', letterSpacing: 1 }}>{p.discount_code}</span>
                              </div>
                            )}
                            {!p.discount_code && p.partner_url && (
                              <div style={{ fontSize: 12, color: '#6E6B62', marginTop: 2 }}>
                                🔗 <a href={p.partner_url} target="_blank" rel="noopener noreferrer" style={{ color: '#B65436' }}>{p.partner_url}</a>
                              </div>
                            )}
                          </>
                        ) : (
                          <>
                            <div style={{ fontSize: 13, color: '#6E6B62', marginBottom: 4 }}>
                              {p.service_type} · {PROVINCES[p.province]} · {p.email}
                            </div>
                            <div style={{ fontSize: 13, color: '#3A3A33', marginBottom: p.notes ? 4 : 0 }}>
                              Aanbod: {p.discount_description}
                            </div>
                            {p.notes && <div style={{ fontSize: 12, color: '#8A9588', fontStyle: 'italic' }}>Notitie: {p.notes}</div>}
                            {(p.vat_number || p.billing_address) && (
                              <div style={{ fontSize: 12, color: '#6E6B62', marginTop: 2, display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                                {p.vat_number && <span>BTW: <strong>{p.vat_number}</strong></span>}
                                {p.billing_address && <span>📍 {p.billing_address}</span>}
                              </div>
                            )}
                          </>
                        )}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
                        {p.partner_type === 'service' && (
                          <>
                            <div style={{ textAlign: 'center' }}>
                              <div style={{ fontSize: 20, fontWeight: 700, color: '#2A3D2E', fontFamily: 'Georgia, serif' }}>{p.verified_codes}</div>
                              <div style={{ fontSize: 11, color: '#6E6B62' }}>geverifieerd</div>
                            </div>
                            <div style={{ textAlign: 'center' }}>
                              <div style={{ fontSize: 20, fontWeight: 700, color: '#B65436', fontFamily: 'Georgia, serif' }}>
                                € {(p.verified_codes * p.fee_per_customer).toFixed(0)}
                              </div>
                              <div style={{ fontSize: 11, color: '#6E6B62' }}>te factureren*</div>
                            </div>
                          </>
                        )}
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                          <button onClick={() => { setEditPartner(p); setFormError('') }} style={{ background: '#F1ECE0', border: '1px solid #D8D0C0', borderRadius: 6, padding: '6px 12px', fontSize: 13, cursor: 'pointer', fontFamily: 'inherit', color: '#3A3A33' }}>
                            Bewerken
                          </button>
                          {p.partner_type === 'service' && (
                            <button onClick={() => handleGenerateInvite(p)} style={{ background: '#F1ECE0', border: '1px solid #D8D0C0', borderRadius: 6, padding: '6px 12px', fontSize: 13, cursor: 'pointer', fontFamily: 'inherit', color: '#3A3A33' }}>
                              Wachtwoord veranderen
                            </button>
                          )}
                          {p.partner_type === 'service' && (
                            <button
                              onClick={() => {
                                const expanded = !teamExpandedMap[p.id]
                                setTeamExpandedMap(m => ({ ...m, [p.id]: expanded }))
                                if (expanded) loadTeamMembers(p.id)
                              }}
                              style={{ background: '#EEF0FD', border: '1px solid #C5CAE9', borderRadius: 6, padding: '6px 12px', fontSize: 13, cursor: 'pointer', fontFamily: 'inherit', color: '#3949AB' }}
                            >
                              👥 Teamleden
                            </button>
                          )}
                          <button onClick={() => handleToggleActive(p)} style={{ background: p.is_active ? '#FEE9E7' : '#E8F5E9', border: `1px solid ${p.is_active ? '#F5C6C0' : '#A5D6A7'}`, borderRadius: 6, padding: '6px 12px', fontSize: 13, cursor: 'pointer', fontFamily: 'inherit', color: p.is_active ? '#B65436' : '#2A3D2E' }}>
                            {p.is_active ? 'Deactiveer' : 'Activeer'}
                          </button>
                          {!p.is_active && (
                            <button onClick={() => setDeleteConfirm(p)} style={{ background: '#FEE9E7', border: '1px solid #F5C6C0', borderRadius: 6, padding: '6px 12px', fontSize: 13, cursor: 'pointer', fontFamily: 'inherit', color: '#c0392b' }}>
                              Verwijderen
                            </button>
                          )}
                        </div>
                      </div>

                      {/* ── Teamleden sectie ── */}
                      {teamExpandedMap[p.id] && p.partner_type === 'service' && (
                        <div style={{ borderTop: '1px solid #EDE9E0', marginTop: 16, paddingTop: 16 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                            <h4 style={{ margin: 0, fontSize: 14, fontWeight: 700, color: '#1A1A17' }}>
                              Teamleden <span style={{ color: '#6E6B62', fontWeight: 400 }}>({teamMembersMap[p.id]?.length ?? 0})</span>
                            </h4>
                            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                              {teamInviteLinkMap[p.id] && (
                                <div style={{ display: 'flex', gap: 6, alignItems: 'center', background: '#F1ECE0', border: '1px solid #D8D0C0', borderRadius: 8, padding: '6px 10px', maxWidth: 340 }}>
                                  <code style={{ fontSize: 11, color: '#3A3A33', flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                    {teamInviteLinkMap[p.id]}
                                  </code>
                                  <button
                                    onClick={() => navigator.clipboard.writeText(teamInviteLinkMap[p.id]).then(() => { setSuccessMsg('Link gekopieerd ✓'); setTimeout(() => setSuccessMsg(''), 2000) })}
                                    style={{ background: '#3949AB', color: '#fff', border: 'none', borderRadius: 6, padding: '4px 10px', fontSize: 12, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap' }}
                                  >
                                    Kopieer
                                  </button>
                                </div>
                              )}
                              <button
                                onClick={() => handleGenerateTeamInvite(p.id)}
                                disabled={teamInviteLoading === p.id}
                                style={{ background: '#3949AB', color: '#fff', border: 'none', borderRadius: 6, padding: '6px 14px', fontSize: 12, fontWeight: 600, cursor: teamInviteLoading === p.id ? 'not-allowed' : 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap' }}
                              >
                                {teamInviteLoading === p.id ? '…' : '+ Teamlid uitnodigen'}
                              </button>
                            </div>
                          </div>
                          {!teamMembersMap[p.id] ? (
                            <p style={{ color: '#6E6B62', fontSize: 13 }}>Laden…</p>
                          ) : teamMembersMap[p.id].length === 0 ? (
                            <p style={{ color: '#8A9588', fontSize: 13, fontStyle: 'italic' }}>Geen teamleden. Genereer een uitnodigingslink om een medewerker toe te voegen.</p>
                          ) : (
                            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                              <thead>
                                <tr style={{ background: '#F1ECE0' }}>
                                  {['Naam', 'E-mail', 'Aangemaakt', ''].map(h => (
                                    <th key={h} style={{ textAlign: 'left', padding: '7px 12px', color: '#6E6B62', fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5 }}>{h}</th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody>
                                {teamMembersMap[p.id].map(m => (
                                  <tr key={m.id} style={{ borderTop: '1px solid #EDE9E0' }}>
                                    <td style={{ padding: '8px 12px', fontWeight: 600, color: '#1A1A17' }}>{m.name}</td>
                                    <td style={{ padding: '8px 12px', color: '#6E6B62' }}>{m.email}</td>
                                    <td style={{ padding: '8px 12px', color: '#6E6B62', whiteSpace: 'nowrap' }}>
                                      {new Date(m.created_at).toLocaleDateString('nl-BE', { day: '2-digit', month: 'short', year: 'numeric' })}
                                    </td>
                                    <td style={{ padding: '8px 12px', textAlign: 'right' }}>
                                      <button
                                        onClick={() => handleDeleteTeamMember(p.id, m.id, m.name)}
                                        disabled={teamDeleteLoading === m.id}
                                        style={{ background: '#FEE9E7', border: '1px solid #F5C6C0', borderRadius: 6, padding: '4px 10px', fontSize: 12, cursor: teamDeleteLoading === m.id ? 'not-allowed' : 'pointer', fontFamily: 'inherit', color: '#B65436' }}
                                      >
                                        {teamDeleteLoading === m.id ? '…' : 'Verwijder'}
                                      </button>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── TAB: BESTELLINGEN ── */}
        {tab === 'orders' && (
          <div>
            <h2 style={{ fontFamily: 'Georgia, serif', fontSize: 22, color: '#1A1A17', marginBottom: 20 }}>Bestellingen</h2>
            <div style={{ background: '#FBF8F2', border: '1px solid #D8D0C0', borderRadius: 16, overflow: 'hidden' }}>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
                  <thead>
                    <tr style={{ background: '#F1ECE0', borderBottom: '2px solid #D8D0C0' }}>
                      {['Klant', 'E-mail', 'Provincie', 'Bedrag', 'Status', 'Datum', 'Factuur', 'PDF', ''].map(h => (
                        <th key={h} style={{ textAlign: 'left', padding: '12px 16px', color: '#6E6B62', fontWeight: 600, fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.5 }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {orders.length === 0 && (
                      <tr><td colSpan={9} style={{ padding: '32px', textAlign: 'center', color: '#6E6B62' }}>Nog geen bestellingen</td></tr>
                    )}
                    {pdfMsg && (
                      <tr><td colSpan={9} style={{ padding: '10px 16px', background: '#E8F5E9', color: '#2A3D2E', fontSize: 13, fontWeight: 600 }}>{pdfMsg}</td></tr>
                    )}
                    {orders.map((o, i) => (
                      <tr key={o.id} style={{ borderBottom: '1px solid #EDE9E0', background: i % 2 === 0 ? 'transparent' : '#F7F3EA' }}>
                        <td style={{ padding: '11px 16px', fontWeight: 600, color: '#1A1A17' }}>{o.customers.first_name} {o.customers.last_name}</td>
                        <td style={{ padding: '11px 16px', color: '#6E6B62' }}>{o.customers.email}</td>
                        <td style={{ padding: '11px 16px', color: '#6E6B62' }}>{PROVINCES[o.customers.province] ?? '—'}</td>
                        <td style={{ padding: '11px 16px', fontWeight: 600 }}>€ {(o.amount_cents / 100).toFixed(2).replace('.', ',')}</td>
                        <td style={{ padding: '11px 16px' }}>
                          <span style={{ fontSize: 12, fontWeight: 600, color: STATUS_COLORS[o.status] ?? '#6E6B62' }}>
                            {STATUS_LABELS[o.status] ?? o.status}
                          </span>
                        </td>
                        <td style={{ padding: '11px 16px', color: '#6E6B62' }}>
                          {new Date(o.paid_at ?? o.created_at).toLocaleDateString('nl-BE', { day: 'numeric', month: 'short', year: 'numeric' })}
                        </td>
                        <td style={{ padding: '11px 16px' }}>
                          {o.invoice_number ? (
                            <button
                              onClick={() => downloadInvoice(o.id)}
                              style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#B65436', fontSize: 12, fontWeight: 600, fontFamily: 'inherit', padding: 0, textDecoration: 'underline' }}
                            >
                              {o.invoice_number}
                            </button>
                          ) : <span style={{ color: '#D8D0C0', fontSize: 12 }}>—</span>}
                        </td>
                        <td style={{ padding: '11px 16px' }}>
                          {o.status === 'paid' ? (
                            o.pdf_main_url ? (
                              <span style={{ fontSize: 12, color: '#2A3D2E', fontWeight: 600 }}>✓ Verstuurd</span>
                            ) : (
                              <button
                                onClick={async () => {
                                  setSendingPdf(o.id)
                                  setPdfMsg('')
                                  const res = await fetch(`/api/admin/orders/${o.id}`, { method: 'POST' })
                                  const data = await res.json()
                                  setSendingPdf(null)
                                  if (res.ok) {
                                    setPdfMsg(`✓ PDF verstuurd naar ${data.sent_to}`)
                                    setTimeout(() => { setPdfMsg(''); loadData() }, 4000)
                                  } else {
                                    setPdfMsg(`✗ Fout: ${data.error}`)
                                  }
                                }}
                                disabled={sendingPdf === o.id}
                                style={{ background: '#2A3D2E', color: '#fff', border: 'none', borderRadius: 6, padding: '5px 12px', fontSize: 12, fontWeight: 600, cursor: sendingPdf === o.id ? 'not-allowed' : 'pointer', fontFamily: 'inherit' }}
                              >
                                {sendingPdf === o.id ? '…' : 'Stuur PDF'}
                              </button>
                            )
                          ) : <span style={{ color: '#D8D0C0', fontSize: 12 }}>—</span>}
                        </td>
                        <td style={{ padding: '11px 16px' }}>
                          <button
                            onClick={() => setEditOrder({ id: o.id, status: o.status, amount_euros: (o.amount_cents / 100).toFixed(2).replace('.', ','), name: `${o.customers.first_name} ${o.customers.last_name}` })}
                            style={{ background: '#F1ECE0', border: '1px solid #D8D0C0', borderRadius: 6, padding: '4px 10px', fontSize: 12, cursor: 'pointer', fontFamily: 'inherit', color: '#3A3A33' }}
                          >
                            Bewerken
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ── TAB: FACTURATIE ── */}
        {tab === 'invoicing' && (() => {
          // Laad maanddata bij eerste keer openen
          if (!invoicingLoaded) {
            fetch('/api/admin/invoicing')
              .then(r => r.json())
              .then(d => { setInvoicingData(d.monthly ?? {}); setInvoicingLoaded(true) })
            return <p style={{ color: '#6E6B62' }}>Laden…</p>
          }

          const now = new Date()
          const thisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
          const fmt = (key: string) => {
            const [y, m] = key.split('-')
            return new Date(Number(y), Number(m) - 1, 1).toLocaleDateString('nl-BE', { month: 'long', year: 'numeric' })
          }

          const partnerEntries = Object.entries(invoicingData)

          return (
            <div>
              <h2 style={{ fontFamily: 'Georgia, serif', fontSize: 22, color: '#1A1A17', marginBottom: 4 }}>Facturatie per partner per maand</h2>
              <p style={{ color: '#6E6B62', fontSize: 14, marginBottom: 24 }}>
                Klik op &ldquo;E-mail versturen&rdquo; bij de betreffende maand om de partner te factureren.
              </p>

              {partnerEntries.length === 0 && (
                <div style={{ background: '#FBF8F2', border: '1px solid #D8D0C0', borderRadius: 12, padding: '32px', textAlign: 'center', color: '#6E6B62' }}>
                  Nog geen geverifieerde codes. Zodra partners codes verifiëren verschijnen ze hier.
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                {partnerEntries.map(([partnerId, pd]) => {
                  const monthEntries = Object.entries(pd.months).sort((a, b) => b[0].localeCompare(a[0]))
                  const partner = partners.find(p => p.id === partnerId)
                  return (
                    <div key={partnerId} style={{ background: '#FBF8F2', border: '1px solid #D8D0C0', borderRadius: 16, overflow: 'hidden' }}>
                      {/* Partner header */}
                      <div style={{ background: '#2A3D2E', padding: '16px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                        <div>
                          <strong style={{ color: '#fff', fontSize: 16 }}>{pd.business_name}</strong>
                          <span style={{ color: '#8A9588', fontSize: 14, marginLeft: 8 }}>({pd.name})</span>
                          <div style={{ fontSize: 13, color: '#8A9588', marginTop: 2 }}>
                            {PROVINCES[pd.province]} · € {pd.fee.toFixed(2).replace('.', ',')} per klant
                            {partner?.vat_number && ` · BTW: ${partner.vat_number}`}
                          </div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontSize: 20, fontWeight: 700, color: '#E8D08A', fontFamily: 'Georgia, serif' }}>
                            € {Object.values(pd.months).reduce((s, m) => s + m.amount, 0).toFixed(2).replace('.', ',')}
                          </div>
                          <div style={{ fontSize: 11, color: '#8A9588' }}>totaal alle maanden</div>
                        </div>
                      </div>

                      {/* Maandtabel */}
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
                        <thead>
                          <tr style={{ background: '#F1ECE0' }}>
                            {['Maand', 'Geverifieerde klanten', 'Bedrag', 'Actie'].map(h => (
                              <th key={h} style={{ textAlign: 'left', padding: '10px 20px', color: '#6E6B62', fontWeight: 600, fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.5 }}>{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {monthEntries.map(([monthKey, entry], i) => (
                            <tr key={monthKey} style={{ borderTop: '1px solid #EDE9E0', background: monthKey === thisMonth ? '#FFFBEF' : (i % 2 === 0 ? 'transparent' : '#F7F3EA') }}>
                              <td style={{ padding: '12px 20px', fontWeight: monthKey === thisMonth ? 700 : 400, color: '#1A1A17' }}>
                                {fmt(monthKey)}
                                {monthKey === thisMonth && <span style={{ marginLeft: 8, fontSize: 11, background: '#E8D08A', color: '#2A3D2E', borderRadius: 4, padding: '2px 6px', fontWeight: 600 }}>Huidig</span>}
                              </td>
                              <td style={{ padding: '12px 20px', color: '#2A3D2E', fontWeight: 600 }}>{entry.count}</td>
                              <td style={{ padding: '12px 20px', color: '#B65436', fontWeight: 700, fontFamily: 'Georgia, serif' }}>€ {entry.amount.toFixed(2).replace('.', ',')}</td>
                              <td style={{ padding: '12px 20px' }}>
                                <a
                                  href={`mailto:${partner?.email ?? ''}?subject=Facturatie ${fmt(monthKey)} — startthuisverpleging&body=Beste ${pd.name},%0D%0A%0D%0AHierbij de facturatie voor ${fmt(monthKey)}:%0D%0A${entry.count} geverifieerde klant(en) × € ${pd.fee.toFixed(2)} = € ${entry.amount.toFixed(2)}%0D%0A%0D%0A${partner?.billing_address ? `Facturatieadres: ${partner.billing_address}%0D%0A` : ''}${partner?.vat_number ? `BTW-nummer: ${partner.vat_number}%0D%0A` : ''}%0D%0AMet vriendelijke groeten,%0D%0APieter Vanermen`}
                                  style={{ background: '#2A3D2E', color: '#fff', padding: '6px 14px', borderRadius: 6, fontSize: 12, fontWeight: 600, textDecoration: 'none', whiteSpace: 'nowrap' }}
                                >
                                  E-mail versturen →
                                </a>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )
                })}
              </div>
            </div>
          )
        })()}

        {/* ── TAB: INFLUENCERS ── */}
        {tab === 'influencers' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
              <div>
                <h2 style={{ fontFamily: 'Georgia, serif', fontSize: 22, color: '#1A1A17', margin: 0 }}>Influencers</h2>
                <p style={{ color: '#6E6B62', fontSize: 13, marginTop: 4 }}>Elke influencer heeft één kortingscode (20%). Uitbetaling: €20 per verkoop via hun code.</p>
              </div>
              <button
                onClick={handleGenerateInfluencerLink}
                disabled={influencerLinkLoading}
                style={{ background: '#E8D08A', color: '#1C2A20', border: 'none', borderRadius: 8, padding: '9px 16px', fontSize: 13, fontWeight: 700, cursor: influencerLinkLoading ? 'not-allowed' : 'pointer', fontFamily: 'inherit' }}
              >
                {influencerLinkLoading ? '…' : '🔗 Influencer onboarding link'}
              </button>
            </div>

            {/* Influencer link banner */}
            {influencerLink && (
              <div style={{ background: '#FBF8F2', border: '2px solid #E8D08A', borderRadius: 12, padding: '20px 24px', marginBottom: 20 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                  <p style={{ fontWeight: 700, fontSize: 14, color: '#1A1A17', margin: 0 }}>
                    Influencer onboarding link <span style={{ fontWeight: 400, color: '#6E6B62', fontSize: 12 }}>(7 dagen geldig · eenmalig)</span>
                  </p>
                  <button onClick={() => setInfluencerLink(null)} style={{ background: 'none', border: 'none', color: '#6E6B62', fontSize: 18, cursor: 'pointer', lineHeight: 1, padding: 0 }}>✕</button>
                </div>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                  <code style={{ background: '#F1ECE0', border: '1px solid #D8D0C0', borderRadius: 6, padding: '8px 12px', fontSize: 12, flex: 1, minWidth: 0, wordBreak: 'break-all', color: '#3A3A33' }}>
                    {influencerLink}
                  </code>
                  <button
                    onClick={() => navigator.clipboard.writeText(influencerLink).then(() => { const b = document.getElementById('copy-inf-btn'); if (b) { b.textContent = 'Gekopieerd ✓'; setTimeout(() => { if (b) b.textContent = 'Kopieer link' }, 2000) } })}
                    id="copy-inf-btn"
                    style={{ background: '#E8D08A', color: '#1C2A20', border: 'none', borderRadius: 8, padding: '9px 16px', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap' }}
                  >
                    Kopieer link
                  </button>
                </div>
                <p style={{ fontSize: 12, color: '#6E6B62', marginTop: 10, marginBottom: 0 }}>
                  Stuur naar de influencer. Zij vullen zelf hun naam, platform, kortingscode en IBAN in.
                </p>
              </div>
            )}

            {!influencersLoaded ? (
              <p style={{ color: '#6E6B62' }}>Laden…</p>
            ) : influencers.length === 0 ? (
              <div style={{ background: '#FBF8F2', border: '1px solid #D8D0C0', borderRadius: 12, padding: '32px', textAlign: 'center', color: '#6E6B62' }}>
                Nog geen influencers. Genereer een onboarding link om te beginnen.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {influencers.map(inf => {
                  const graceEnd = inf.deactivated_at ? (() => { const d = new Date(inf.deactivated_at!); d.setMonth(d.getMonth() + 3); return d })() : null
                  const inGrace = !inf.is_active && graceEnd && new Date() < graceEnd
                  const fullyEnded = !inf.is_active && (!graceEnd || new Date() >= graceEnd)

                  return (
                    <div key={inf.id} style={{ background: '#FBF8F2', border: `1.5px solid ${inGrace ? '#F5C6C0' : fullyEnded ? '#EDE9E0' : '#D8D0C0'}`, borderRadius: 12, padding: '20px 24px', opacity: fullyEnded ? 0.6 : 1 }}>
                      {editInfluencer?.id === inf.id ? (
                        // Edit mode
                        <form onSubmit={handleSaveInfluencer}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
                            <strong style={{ fontSize: 16 }}>Influencer bewerken</strong>
                            <button type="button" onClick={() => { setEditInfluencer(null); setFormError('') }} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#6E6B62', fontSize: 20 }}>✕</button>
                          </div>
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 20px' }}>
                            <div>
                              <label style={labelStyle}>Naam</label>
                              <input value={editInfluencer.name} onChange={e => setEditInfluencer({ ...editInfluencer, name: e.target.value })} style={inputStyle} />
                            </div>
                            <div>
                              <label style={labelStyle}>E-mailadres</label>
                              <input type="email" value={editInfluencer.email} onChange={e => setEditInfluencer({ ...editInfluencer, email: e.target.value })} style={inputStyle} />
                            </div>
                            <div>
                              <label style={labelStyle}>Platform</label>
                              <select value={editInfluencer.platform} onChange={e => setEditInfluencer({ ...editInfluencer, platform: e.target.value })} style={{ ...inputStyle }}>
                                {Object.entries(PLATFORM_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                              </select>
                            </div>
                            <div>
                              <label style={labelStyle}>Gebruikersnaam / Handle</label>
                              <input value={editInfluencer.social_handle} onChange={e => setEditInfluencer({ ...editInfluencer, social_handle: e.target.value })} style={inputStyle} />
                            </div>
                            <div>
                              <label style={labelStyle}>Profiellink <span style={{ color: '#9E9B91', fontWeight: 400, textTransform: 'none', letterSpacing: 0 }}>(optioneel)</span></label>
                              <input type="url" value={editInfluencer.profile_url ?? ''} onChange={e => setEditInfluencer({ ...editInfluencer, profile_url: e.target.value })} style={inputStyle} />
                            </div>
                            <div>
                              <label style={labelStyle}>Kortingscode</label>
                              <input value={editInfluencer.discount_code} onChange={e => setEditInfluencer({ ...editInfluencer, discount_code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '') })} style={{ ...inputStyle, fontFamily: 'monospace', letterSpacing: 1 }} />
                            </div>
                            <div>
                              <label style={labelStyle}>IBAN</label>
                              <input value={editInfluencer.iban ?? ''} onChange={e => setEditInfluencer({ ...editInfluencer, iban: e.target.value })} placeholder="BE12 3456 7890 1234" style={{ ...inputStyle, fontFamily: 'monospace' }} />
                            </div>
                            <div>
                              <label style={labelStyle}>Naam rekeninghouder</label>
                              <input value={editInfluencer.iban_name ?? ''} onChange={e => setEditInfluencer({ ...editInfluencer, iban_name: e.target.value })} style={inputStyle} />
                            </div>
                          </div>
                          <div>
                            <label style={labelStyle}>Interne notities</label>
                            <input value={editInfluencer.notes ?? ''} onChange={e => setEditInfluencer({ ...editInfluencer, notes: e.target.value })} style={inputStyle} />
                          </div>
                          {formError && <p style={{ color: '#B65436', fontSize: 13 }}>{formError}</p>}
                          <button type="submit" disabled={formLoading} style={{ background: '#2A3D2E', color: '#fff', border: 'none', borderRadius: 8, padding: '9px 20px', fontSize: 14, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
                            {formLoading ? 'Opslaan…' : 'Opslaan ✓'}
                          </button>
                        </form>
                      ) : (
                        // Weergave mode
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
                          <div style={{ flex: 1, minWidth: 260 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6, flexWrap: 'wrap' }}>
                              <strong style={{ fontSize: 15, color: '#1A1A17' }}>{inf.name}</strong>
                              {/* Platform badge */}
                              <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: 20, fontSize: 11, fontWeight: 600, background: '#1C2A20', color: '#E8D08A', border: 'none' }}>
                                {PLATFORM_LABELS[inf.platform] ?? inf.platform}
                              </span>
                              {/* Status badge */}
                              {inf.is_active && (
                                <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: 20, fontSize: 11, fontWeight: 600, background: '#E8F5E9', color: '#2A3D2E', border: '1px solid #A5D6A7' }}>Actief</span>
                              )}
                              {inGrace && (
                                <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: 20, fontSize: 11, fontWeight: 600, background: '#FEE9E7', color: '#B65436', border: '1px solid #F5C6C0' }}>
                                  Grace t.e.m. {graceEnd?.toLocaleDateString('nl-BE', { day: 'numeric', month: 'short' })}
                                </span>
                              )}
                              {fullyEnded && (
                                <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: 20, fontSize: 11, fontWeight: 600, background: '#F1ECE0', color: '#6E6B62', border: '1px solid #D8D0C0' }}>Beëindigd</span>
                              )}
                              {/* Influencer badge */}
                              <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: 20, fontSize: 11, fontWeight: 600, background: '#FFF8E1', color: '#B65436', border: '1px solid #E8D08A' }}>Influencer</span>
                            </div>
                            <div style={{ fontSize: 13, color: '#6E6B62', marginBottom: 4 }}>
                              {inf.social_handle} · {inf.email}
                              {inf.profile_url && <> · <a href={inf.profile_url} target="_blank" rel="noopener noreferrer" style={{ color: '#B65436' }}>profiel ↗</a></>}
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: inf.notes ? 4 : 0 }}>
                              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: '#1C2A20', borderRadius: 6, padding: '4px 10px' }}>
                                <span style={{ fontSize: 10, color: 'rgba(232,208,138,0.75)', textTransform: 'uppercase', letterSpacing: 0.5 }}>Code:</span>
                                <span style={{ fontFamily: 'monospace', fontSize: 13, fontWeight: 700, color: '#E8D08A', letterSpacing: 1 }}>{inf.discount_code}</span>
                              </div>
                            </div>
                            {inf.iban && (
                              <div style={{ fontSize: 12, color: '#6E6B62', marginTop: 4 }}>
                                IBAN: <strong style={{ fontFamily: 'monospace' }}>{inf.iban}</strong>
                                {inf.iban_name && <> · {inf.iban_name}</>}
                              </div>
                            )}
                            {inf.notes && <div style={{ fontSize: 12, color: '#8A9588', fontStyle: 'italic', marginTop: 2 }}>Notitie: {inf.notes}</div>}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
                            <div style={{ textAlign: 'center' }}>
                              <div style={{ fontSize: 20, fontWeight: 700, color: '#2A3D2E', fontFamily: 'Georgia, serif' }}>{inf.total_uses}</div>
                              <div style={{ fontSize: 11, color: '#6E6B62' }}>verkopen</div>
                            </div>
                            <div style={{ textAlign: 'center' }}>
                              <div style={{ fontSize: 20, fontWeight: 700, color: '#B65436', fontFamily: 'Georgia, serif' }}>€ {inf.total_earnings}</div>
                              <div style={{ fontSize: 11, color: '#6E6B62' }}>uitbetaling</div>
                            </div>
                            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                              <button onClick={() => { setEditInfluencer(inf); setFormError('') }} style={{ background: '#F1ECE0', border: '1px solid #D8D0C0', borderRadius: 6, padding: '6px 12px', fontSize: 13, cursor: 'pointer', fontFamily: 'inherit', color: '#3A3A33' }}>
                                Bewerken
                              </button>
                              {!fullyEnded && (
                                <button onClick={() => setDeleteInfluencerConfirm(inf)} style={{ background: '#FEE9E7', border: '1px solid #F5C6C0', borderRadius: 6, padding: '6px 12px', fontSize: 13, cursor: 'pointer', fontFamily: 'inherit', color: '#B65436' }}>
                                  {inf.is_active ? 'Deactiveren' : 'Al gedeactiveerd'}
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {/* ── TAB: E-MAILLIJST ── */}
        {tab === 'emails' && (
          <div>
            <h2 style={{ fontFamily: 'Georgia, serif', fontSize: 22, color: '#1A1A17', marginBottom: 4 }}>E-maillijst kopers</h2>
            <p style={{ color: '#6E6B62', fontSize: 14, marginBottom: 24 }}>
              Exporteer de e-mailadressen van betalende klanten als CSV-bestand. Importeer dit in Mailchimp, Brevo of een ander e-mailtool.
            </p>

            {/* Stat cards */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px,1fr))', gap: 14, marginBottom: 28 }}>
              <div style={{ background: '#FBF8F2', border: '1px solid #D8D0C0', borderRadius: 12, padding: '18px 20px' }}>
                <div style={{ fontSize: 32, fontWeight: 700, color: '#2A3D2E', fontFamily: 'Georgia, serif' }}>
                  {emailStats ? emailStats.total : '…'}
                </div>
                <div style={{ fontSize: 12, color: '#6E6B62', marginTop: 2 }}>Totale kopers</div>
              </div>
              <div style={{ background: '#FBF8F2', border: '1px solid #D8D0C0', borderRadius: 12, padding: '18px 20px' }}>
                <div style={{ fontSize: 32, fontWeight: 700, color: '#B65436', fontFamily: 'Georgia, serif' }}>
                  {emailStats ? emailStats.with_consent : '…'}
                </div>
                <div style={{ fontSize: 12, color: '#6E6B62', marginTop: 2 }}>Expliciete toestemming</div>
              </div>
            </div>

            {/* Download knoppen */}
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 28 }}>
              <a
                href="/api/admin/export-emails?filter=consent"
                download
                style={{ background: '#2A3D2E', color: '#fff', borderRadius: 8, padding: '12px 20px', fontSize: 14, fontWeight: 600, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 8 }}
              >
                ↓ Download met toestemming (veiligst)
              </a>
              <a
                href="/api/admin/export-emails?filter=all"
                download
                style={{ background: '#FBF8F2', color: '#2A3D2E', border: '1.5px solid #2A3D2E', borderRadius: 8, padding: '12px 20px', fontSize: 14, fontWeight: 600, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 8 }}
              >
                ↓ Download alle kopers
              </a>
            </div>

            {/* GDPR uitleg */}
            <div style={{ background: '#FBF8F2', border: '1px solid #D8D0C0', borderLeft: '3px solid #B65436', borderRadius: 10, padding: '20px 24px', maxWidth: 680 }}>
              <p style={{ fontWeight: 700, fontSize: 14, color: '#1A1A17', marginBottom: 10 }}>GDPR — wat mag je sturen?</p>
              <div style={{ fontSize: 13, color: '#3A3A33', lineHeight: 1.6, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <p><strong style={{ color: '#2A3D2E' }}>Met toestemming (groen vinkje bij bestelling):</strong> deze klanten kozen actief voor e-mails. Je mag hen onbeperkt mailing sturen, zolang je altijd een uitschrijflink voorziet.</p>
                <p><strong style={{ color: '#6E6B62' }}>Alle kopers (gerechtvaardigd belang):</strong> als bestaande klant mag je hen ook mailen over gelijkaardige producten/diensten — bv. nieuwe gids, kortingsactie, update. Verplicht: altijd een duidelijke uitschrijflink in de mail. Gebruik dit niet voor ongerelateerde reclame.</p>
                <p style={{ fontSize: 12, color: '#8A9588', borderTop: '1px solid #D8D0C0', paddingTop: 8, marginTop: 4 }}>
                  Zet in elke marketingmail: &ldquo;Wil je geen e-mails meer ontvangen? Stuur een bericht naar info@startthuisverpleging.be&rdquo; of gebruik de uitschrijflink van je e-mailtool.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* ── TAB: ORGANISATIES ── */}
        {tab === 'organizations' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
              <div>
                <h2 style={{ fontFamily: 'Georgia, serif', fontSize: 22, color: '#1A1A17', margin: 0 }}>Organisaties</h2>
                <p style={{ color: '#6E6B62', fontSize: 13, marginTop: 4 }}>Bedrijven met meerdere kantoren (bv. Xerius). Elke org heeft eigen kantooraccounts.</p>
              </div>
              <button
                onClick={handleGenerateOrgLink}
                disabled={orgLinkLoading}
                style={{ background: '#3949AB', color: '#fff', border: 'none', borderRadius: 8, padding: '9px 16px', fontSize: 13, fontWeight: 700, cursor: orgLinkLoading ? 'not-allowed' : 'pointer', fontFamily: 'inherit' }}
              >
                {orgLinkLoading ? '…' : '🔗 Organisatie onboarding link'}
              </button>
            </div>

            {/* Org onboarding link banner */}
            {orgLink && (
              <div style={{ background: '#FBF8F2', border: '2px solid #3949AB', borderRadius: 12, padding: '20px 24px', marginBottom: 20 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                  <p style={{ fontWeight: 700, fontSize: 14, color: '#1A1A17', margin: 0 }}>
                    Organisatie onboarding link <span style={{ fontWeight: 400, color: '#6E6B62', fontSize: 12 }}>(7 dagen geldig · eenmalig)</span>
                  </p>
                  <button onClick={() => setOrgLink(null)} style={{ background: 'none', border: 'none', color: '#6E6B62', fontSize: 18, cursor: 'pointer', lineHeight: 1, padding: 0 }}>✕</button>
                </div>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                  <code style={{ background: '#F1ECE0', border: '1px solid #D8D0C0', borderRadius: 6, padding: '8px 12px', fontSize: 12, flex: 1, minWidth: 0, wordBreak: 'break-all', color: '#3A3A33' }}>
                    {orgLink}
                  </code>
                  <button
                    onClick={() => navigator.clipboard.writeText(orgLink).then(() => { const b = document.getElementById('copy-org-btn'); if (b) { b.textContent = 'Gekopieerd ✓'; setTimeout(() => { if (b) b.textContent = 'Kopieer link' }, 2000) } })}
                    id="copy-org-btn"
                    style={{ background: '#3949AB', color: '#fff', border: 'none', borderRadius: 8, padding: '9px 16px', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap' }}
                  >
                    Kopieer link
                  </button>
                </div>
                <p style={{ fontSize: 12, color: '#6E6B62', marginTop: 10, marginBottom: 0 }}>
                  Organisatie vult naam, aanbod en codemode in. Daarna genereer jij kantoor-links per kantoor.
                </p>
              </div>
            )}

            {/* Org office link banners */}
            {Object.entries(officeLinkMap).map(([orgId, url]) => {
              const org = orgs.find(o => o.id === orgId)
              return (
                <div key={orgId} style={{ background: '#FBF8F2', border: '2px solid #2A3D2E', borderRadius: 12, padding: '20px 24px', marginBottom: 16 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                    <p style={{ fontWeight: 700, fontSize: 14, color: '#1A1A17', margin: 0 }}>
                      Kantoor onboarding link — {org?.business_name ?? orgId} <span style={{ fontWeight: 400, color: '#6E6B62', fontSize: 12 }}>(7 dagen geldig · eenmalig)</span>
                    </p>
                    <button onClick={() => setOfficeLinkMap(m => { const n = { ...m }; delete n[orgId]; return n })} style={{ background: 'none', border: 'none', color: '#6E6B62', fontSize: 18, cursor: 'pointer', lineHeight: 1, padding: 0 }}>✕</button>
                  </div>
                  <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                    <code style={{ background: '#F1ECE0', border: '1px solid #D8D0C0', borderRadius: 6, padding: '8px 12px', fontSize: 12, flex: 1, minWidth: 0, wordBreak: 'break-all', color: '#3A3A33' }}>{url}</code>
                    <button
                      onClick={() => navigator.clipboard.writeText(url).then(() => { const b = document.getElementById(`copy-off-btn-${orgId}`); if (b) { b.textContent = 'Gekopieerd ✓'; setTimeout(() => { if (b) b.textContent = 'Kopieer link' }, 2000) } })}
                      id={`copy-off-btn-${orgId}`}
                      style={{ background: '#2A3D2E', color: '#fff', border: 'none', borderRadius: 8, padding: '9px 16px', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap' }}
                    >
                      Kopieer link
                    </button>
                  </div>
                </div>
              )
            })}

            {!orgsLoaded ? (
              <p style={{ color: '#6E6B62' }}>Laden…</p>
            ) : orgs.length === 0 ? (
              <div style={{ background: '#FBF8F2', border: '1px solid #D8D0C0', borderRadius: 12, padding: '32px', textAlign: 'center', color: '#6E6B62' }}>
                Nog geen organisaties. Genereer een onboarding link hierboven.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {orgs.map(org => (
                  <div key={org.id} style={{ background: '#FBF8F2', border: '1px solid #D8D0C0', borderRadius: 16, overflow: 'hidden' }}>
                    {/* Org header */}
                    <div style={{ padding: '20px 24px', borderBottom: '1px solid #EDE9E0', display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <h3 style={{ fontFamily: 'Georgia, serif', fontSize: 18, color: '#1A1A17', margin: 0 }}>{org.business_name}</h3>
                          <Pill active={org.is_active} />
                          <span style={{ background: '#EEF0FD', color: '#3949AB', padding: '2px 8px', borderRadius: 6, fontSize: 11, fontWeight: 700 }}>
                            {org.code_mode === 'shared' ? 'Gedeelde code' : 'Code per kantoor'}
                          </span>
                          {org.bundle_invoicing && (
                            <span style={{ background: '#E8F5E9', color: '#2A3D2E', padding: '2px 8px', borderRadius: 6, fontSize: 11, fontWeight: 700 }}>Facturatie gebundeld</span>
                          )}
                        </div>
                        <p style={{ color: '#6E6B62', fontSize: 13, margin: '4px 0 0' }}>
                          {org.service_type} · {org.name} · {org.email} · {org.offices.length} kantoren · {org.total_verified_codes} geverifieerde klanten · € {org.fee_per_customer.toFixed(2).replace('.', ',')} p/klant
                        </p>
                      </div>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <button
                          onClick={() => handleGenerateOfficeLink(org.id)}
                          disabled={officeLinkLoading === org.id}
                          style={{ background: '#2A3D2E', color: '#fff', border: 'none', borderRadius: 7, padding: '7px 14px', fontSize: 12, fontWeight: 600, cursor: officeLinkLoading === org.id ? 'not-allowed' : 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap' }}
                        >
                          {officeLinkLoading === org.id ? '…' : '🔗 Kantoor link'}
                        </button>
                        <button
                          onClick={() => setEditOrg({ ...org })}
                          style={{ background: 'transparent', border: '1px solid #D8D0C0', borderRadius: 7, padding: '7px 14px', fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', color: '#3A3A33' }}
                        >
                          Bewerken
                        </button>
                        <button
                          onClick={() => handleToggleOrgActive(org)}
                          style={{ background: 'transparent', border: `1px solid ${org.is_active ? '#F5C6C0' : '#A5D6A7'}`, borderRadius: 7, padding: '7px 14px', fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', color: org.is_active ? '#B65436' : '#2A3D2E' }}
                        >
                          {org.is_active ? 'Deactiveren' : 'Activeren'}
                        </button>
                        {!org.is_active && (
                          <button
                            onClick={() => handleDeleteOrg(org)}
                            disabled={orgDeleteLoading === org.id}
                            style={{ background: '#FEE9E7', border: '1px solid #F5C6C0', borderRadius: 7, padding: '7px 14px', fontSize: 12, fontWeight: 600, cursor: orgDeleteLoading === org.id ? 'not-allowed' : 'pointer', fontFamily: 'inherit', color: '#B65436' }}
                          >
                            {orgDeleteLoading === org.id ? '…' : 'Verwijderen'}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Kantoren tabel */}
                    {org.offices.length > 0 && (
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                        <thead>
                          <tr style={{ background: '#F1ECE0' }}>
                            {['Kantoor', 'Provincie', 'Status', 'Geverifieerde klanten', ''].map(h => (
                              <th key={h} style={{ textAlign: 'left', padding: '8px 20px', color: '#6E6B62', fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5 }}>{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {org.offices.map((office, i) => (
                            <React.Fragment key={office.id}>
                            <tr style={{ borderTop: '1px solid #EDE9E0', background: i % 2 === 0 ? 'transparent' : '#FAFAF7' }}>
                              <td style={{ padding: '10px 20px', fontWeight: 600, color: '#1A1A17' }}>{office.business_name}</td>
                              <td style={{ padding: '10px 20px', color: '#6E6B62' }}>
                                {PROVINCES[office.province] ?? office.province}
                                {office.province_2 && <span style={{ color: '#3949AB', fontWeight: 600 }}> + {PROVINCES[office.province_2] ?? office.province_2}</span>}
                              </td>
                              <td style={{ padding: '10px 20px' }}><Pill active={office.is_active} /></td>
                              <td style={{ padding: '10px 20px', fontWeight: 700, color: '#2A3D2E' }}>{office.verified_codes}</td>
                              <td style={{ padding: '10px 20px', textAlign: 'right' }}>
                                <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                                  <button
                                    onClick={() => setEditOffice({ ...office, orgId: org.id, orgHasOwnDesc: org.offices_have_own_description, orgHasOwnBilling: org.offices_have_own_billing, orgHasDeal2: org.has_deal2, orgDeal1Name: org.deal1_name, orgDeal2Name: org.deal2_name })}
                                    style={{ background: 'transparent', border: '1px solid #D8D0C0', borderRadius: 6, padding: '4px 10px', fontSize: 12, cursor: 'pointer', fontFamily: 'inherit', color: '#3A3A33', whiteSpace: 'nowrap' }}
                                  >
                                    Bewerken
                                  </button>
                                  <button
                                    onClick={() => {
                                      const expanded = !officeTeamExpandedMap[office.id]
                                      setOfficeTeamExpandedMap(m => ({ ...m, [office.id]: expanded }))
                                      if (expanded) loadOfficeTeamMembers(org.id, office.id)
                                    }}
                                    style={{ background: '#EEF0FD', border: '1px solid #C5CAE9', borderRadius: 6, padding: '4px 10px', fontSize: 12, cursor: 'pointer', fontFamily: 'inherit', color: '#3949AB', whiteSpace: 'nowrap' }}
                                  >
                                    👥 Team
                                  </button>
                                  <button
                                    onClick={() => handleDeleteOffice(org.id, office.id, office.business_name)}
                                    disabled={officeDeleteLoading === office.id}
                                    style={{ background: '#FEE9E7', border: '1px solid #F5C6C0', borderRadius: 6, padding: '4px 12px', fontSize: 12, cursor: officeDeleteLoading === office.id ? 'not-allowed' : 'pointer', fontFamily: 'inherit', color: '#B65436' }}
                                  >
                                    {officeDeleteLoading === office.id ? '…' : 'Verwijder'}
                                  </button>
                                </div>
                              </td>
                            </tr>
                            {/* Teamleden sectie per kantoor */}
                            {officeTeamExpandedMap[office.id] && (
                              <tr>
                                <td colSpan={5} style={{ padding: '0 20px 16px', background: '#F7F5EF' }}>
                                  <div style={{ borderTop: '1px solid #EDE9E0', paddingTop: 14 }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
                                      <span style={{ fontSize: 13, fontWeight: 700, color: '#1A1A17' }}>
                                        Teamleden <span style={{ color: '#6E6B62', fontWeight: 400 }}>({officeTeamMembersMap[office.id]?.length ?? 0})</span>
                                      </span>
                                      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                                        {officeTeamInviteLinkMap[office.id] && (
                                          <div style={{ display: 'flex', gap: 6, alignItems: 'center', background: '#F1ECE0', border: '1px solid #D8D0C0', borderRadius: 8, padding: '5px 10px', maxWidth: 300 }}>
                                            <code style={{ fontSize: 11, color: '#3A3A33', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                              {officeTeamInviteLinkMap[office.id]}
                                            </code>
                                            <button
                                              onClick={() => navigator.clipboard.writeText(officeTeamInviteLinkMap[office.id]).then(() => { setSuccessMsg('Link gekopieerd ✓'); setTimeout(() => setSuccessMsg(''), 2000) })}
                                              style={{ background: '#3949AB', color: '#fff', border: 'none', borderRadius: 5, padding: '3px 8px', fontSize: 11, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap' }}
                                            >
                                              Kopieer
                                            </button>
                                          </div>
                                        )}
                                        <button
                                          onClick={() => handleGenerateOfficeTeamInvite(org.id, office.id)}
                                          disabled={officeTeamInviteLoading === office.id}
                                          style={{ background: '#3949AB', color: '#fff', border: 'none', borderRadius: 6, padding: '5px 12px', fontSize: 12, fontWeight: 600, cursor: officeTeamInviteLoading === office.id ? 'not-allowed' : 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap' }}
                                        >
                                          {officeTeamInviteLoading === office.id ? '…' : '+ Uitnodigen'}
                                        </button>
                                      </div>
                                    </div>
                                    {!officeTeamMembersMap[office.id] ? (
                                      <p style={{ color: '#6E6B62', fontSize: 12 }}>Laden…</p>
                                    ) : officeTeamMembersMap[office.id].length === 0 ? (
                                      <p style={{ color: '#8A9588', fontSize: 12, fontStyle: 'italic' }}>Geen teamleden. Genereer een uitnodigingslink.</p>
                                    ) : (
                                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                                        <thead>
                                          <tr style={{ background: '#F1ECE0' }}>
                                            {['Naam', 'E-mail', 'Aangemaakt', ''].map(h => (
                                              <th key={h} style={{ textAlign: 'left', padding: '6px 10px', color: '#6E6B62', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5 }}>{h}</th>
                                            ))}
                                          </tr>
                                        </thead>
                                        <tbody>
                                          {officeTeamMembersMap[office.id].map(m => (
                                            <tr key={m.id} style={{ borderTop: '1px solid #EDE9E0' }}>
                                              <td style={{ padding: '7px 10px', fontWeight: 600, color: '#1A1A17' }}>{m.name}</td>
                                              <td style={{ padding: '7px 10px', color: '#6E6B62' }}>{m.email}</td>
                                              <td style={{ padding: '7px 10px', color: '#6E6B62', whiteSpace: 'nowrap' }}>
                                                {new Date(m.created_at).toLocaleDateString('nl-BE', { day: '2-digit', month: 'short', year: 'numeric' })}
                                              </td>
                                              <td style={{ padding: '7px 10px', textAlign: 'right' }}>
                                                <button
                                                  onClick={() => handleDeleteOfficeTeamMember(org.id, office.id, m.id, m.name)}
                                                  disabled={officeTeamDeleteLoading === m.id}
                                                  style={{ background: '#FEE9E7', border: '1px solid #F5C6C0', borderRadius: 5, padding: '3px 8px', fontSize: 11, cursor: officeTeamDeleteLoading === m.id ? 'not-allowed' : 'pointer', fontFamily: 'inherit', color: '#B65436' }}
                                                >
                                                  {officeTeamDeleteLoading === m.id ? '…' : 'Verwijder'}
                                                </button>
                                              </td>
                                            </tr>
                                          ))}
                                        </tbody>
                                      </table>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            )}
                            </React.Fragment>
                          ))}
                        </tbody>
                      </table>
                    )}
                    {org.offices.length === 0 && (
                      <p style={{ padding: '16px 24px', color: '#8A9588', fontSize: 13 }}>
                        Nog geen kantoren geregistreerd. Genereer een kantoor onboarding link en stuur deze door.
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── TAB: LEADS (Opstartcheck) ── */}
        {tab === 'leads' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
              <div>
                <h2 style={{ fontFamily: 'Georgia, serif', fontSize: 22, color: '#1A1A17', margin: 0 }}>Leads — Opstartcheck</h2>
                <p style={{ color: '#6E6B62', fontSize: 13, marginTop: 4 }}>Mensen die de gratis Opstartcheck aanvroegen. Dit getal gebruik je in partnergesprekken.</p>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <a
                  href={`/api/admin/leads/export${leadsProvinceFilter ? `?province=${leadsProvinceFilter}` : ''}${leadsConsentFilter ? `${leadsProvinceFilter ? '&' : '?'}consent=true` : ''}`}
                  style={{ background: '#2A3D2E', color: '#fff', borderRadius: 8, padding: '9px 16px', fontSize: 13, fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                >
                  ↓ Exporteer CSV
                </a>
              </div>
            </div>

            {/* Provincietellers — groot en duidelijk voor partnergesprekken */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12, marginBottom: 28 }}>
              {['ANT', 'LIM', 'OVL', 'VBR', 'WVL'].map(code => {
                const prov = leadsData?.perProvince[code]
                return (
                  <button
                    key={code}
                    onClick={() => {
                      const newProv = leadsProvinceFilter === code ? '' : code
                      setLeadsProvinceFilter(newProv)
                      loadLeads(newProv || undefined, leadsConsentFilter || undefined)
                    }}
                    style={{
                      background: leadsProvinceFilter === code ? '#2A3D2E' : '#FBF8F2',
                      border: leadsProvinceFilter === code ? '2px solid #2A3D2E' : '1px solid #D8D0C0',
                      borderRadius: 12,
                      padding: '16px 18px',
                      textAlign: 'left',
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                    }}
                  >
                    <div style={{ fontSize: 34, fontWeight: 700, color: leadsProvinceFilter === code ? '#E8D08A' : '#2A3D2E', fontFamily: 'Georgia, serif', lineHeight: 1 }}>
                      {prov ? prov.total : '…'}
                    </div>
                    <div style={{ fontSize: 12, color: leadsProvinceFilter === code ? 'rgba(232,208,138,0.8)' : '#6E6B62', marginTop: 4 }}>
                      {prov?.label ?? code}
                    </div>
                    {prov && prov.last7 > 0 && (
                      <div style={{ fontSize: 11, color: leadsProvinceFilter === code ? 'rgba(232,208,138,0.65)' : '#B65436', marginTop: 2 }}>
                        +{prov.last7} deze week
                      </div>
                    )}
                  </button>
                )
              })}
              <div style={{ background: '#FBF8F2', border: '1px solid #D8D0C0', borderRadius: 12, padding: '16px 18px' }}>
                <div style={{ fontSize: 34, fontWeight: 700, color: '#1A1A17', fontFamily: 'Georgia, serif', lineHeight: 1 }}>{leadsData ? leadsData.total : '…'}</div>
                <div style={{ fontSize: 12, color: '#6E6B62', marginTop: 4 }}>Totaal</div>
                {leadsData && leadsData.last7 > 0 && (
                  <div style={{ fontSize: 11, color: '#B65436', marginTop: 2 }}>+{leadsData.last7} deze week</div>
                )}
              </div>
            </div>

            {/* Filters */}
            <div style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap', alignItems: 'center' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#3A3A33', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={leadsConsentFilter}
                  onChange={e => {
                    setLeadsConsentFilter(e.target.checked)
                    loadLeads(leadsProvinceFilter || undefined, e.target.checked || undefined)
                  }}
                  style={{ accentColor: '#2A3D2E' }}
                />
                Alleen met marketingtoestemming
              </label>
              {(leadsProvinceFilter || leadsConsentFilter) && (
                <button
                  onClick={() => { setLeadsProvinceFilter(''); setLeadsConsentFilter(false); loadLeads() }}
                  style={{ background: 'none', border: '1px solid #D8D0C0', borderRadius: 6, padding: '4px 10px', fontSize: 12, cursor: 'pointer', fontFamily: 'inherit', color: '#6E6B62' }}
                >
                  ✕ Filter wissen
                </button>
              )}
            </div>

            {/* Leads tabel */}
            {!leadsLoaded ? (
              <p style={{ color: '#6E6B62', fontSize: 14 }}>Laden…</p>
            ) : !leadsData || leadsData.leads.length === 0 ? (
              <div style={{ background: '#FBF8F2', border: '1px solid #D8D0C0', borderRadius: 12, padding: '32px', textAlign: 'center', color: '#6E6B62', fontSize: 14 }}>
                Nog geen leads {leadsProvinceFilter ? `voor ${leadsData?.perProvince[leadsProvinceFilter]?.label ?? leadsProvinceFilter}` : ''}.
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                  <thead>
                    <tr style={{ background: '#F1ECE0' }}>
                      {['E-mail', 'Provincie', 'Profiel', 'Bron', 'Consent', 'Klant', 'Datum'].map(h => (
                        <th key={h} style={{ textAlign: 'left', padding: '9px 14px', color: '#6E6B62', fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5, whiteSpace: 'nowrap' }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {leadsData.leads.map((lead, i) => (
                      <tr key={lead.id} style={{ borderTop: '1px solid #EDE9E0', background: i % 2 === 0 ? 'transparent' : '#FAFAF7' }}>
                        <td style={{ padding: '9px 14px', color: '#1A1A17' }}>
                          <a href={`mailto:${lead.email}`} style={{ color: '#B65436', textDecoration: 'none' }}>{lead.email}</a>
                          {lead.unsubscribed_at && <span style={{ marginLeft: 6, fontSize: 10, color: '#8A9588', background: '#F1ECE0', borderRadius: 4, padding: '1px 5px' }}>uitgeschreven</span>}
                        </td>
                        <td style={{ padding: '9px 14px', color: '#3A3A33' }}>{PROVINCES[lead.province] ?? lead.province}</td>
                        <td style={{ padding: '9px 14px', color: '#6E6B62' }}>
                          {lead.profile === 'student' ? 'Afgestudeerd' : lead.profile === 'employed' ? 'In loondienst' : '—'}
                        </td>
                        <td style={{ padding: '9px 14px', color: '#6E6B62', fontSize: 12 }}>
                          {lead.source ?? '—'}
                          {lead.utm_campaign && <><br /><span style={{ color: '#8A9588' }}>{lead.utm_campaign}</span></>}
                        </td>
                        <td style={{ padding: '9px 14px' }}>
                          {lead.marketing_consent
                            ? <span style={{ color: '#2A3D2E', fontWeight: 700 }}>✓</span>
                            : <span style={{ color: '#8A9588' }}>—</span>}
                        </td>
                        <td style={{ padding: '9px 14px' }}>
                          {lead.is_converted
                            ? <span style={{ color: '#2A3D2E', fontWeight: 700, fontSize: 12 }}>✓ Klant</span>
                            : <span style={{ color: '#8A9588' }}>—</span>}
                        </td>
                        <td style={{ padding: '9px 14px', color: '#6E6B62', whiteSpace: 'nowrap' }}>
                          {new Date(lead.created_at).toLocaleDateString('nl-BE', { day: 'numeric', month: 'short' })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

      </main>

      {/* ── MODAL: KANTOOR BEWERKEN ── */}
      {editOffice && (
        <div onClick={e => { if (e.target === e.currentTarget) setEditOffice(null) }} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <div style={{ background: '#FBF8F2', borderRadius: 16, padding: '32px', width: '100%', maxWidth: 560, position: 'relative', maxHeight: '90vh', overflowY: 'auto' }}>
            <button onClick={() => setEditOffice(null)} style={{ position: 'absolute', top: 16, right: 16, background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', color: '#6E6B62', lineHeight: 1 }}>✕</button>
            <h2 style={{ fontFamily: 'Georgia, serif', fontSize: 20, color: '#1A1A17', marginBottom: 20 }}>Kantoor bewerken — {editOffice.business_name}</h2>

            <p style={{ fontSize: 11, fontWeight: 700, color: '#2A3D2E', textTransform: 'uppercase', letterSpacing: 1, margin: '0 0 12px', borderBottom: '1px solid #D8D0C0', paddingBottom: 8 }}>Contactgegevens</p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 16px' }}>
              <div style={{ marginBottom: 14 }}>
                <label style={labelStyle}>Naam contactpersoon</label>
                <input value={editOffice.name ?? ''} onChange={e => setEditOffice({ ...editOffice, name: e.target.value })} style={inputStyle} />
              </div>
              <div style={{ marginBottom: 14 }}>
                <label style={labelStyle}>E-mailadres</label>
                <input type="email" value={editOffice.email ?? ''} onChange={e => setEditOffice({ ...editOffice, email: e.target.value })} style={inputStyle} />
              </div>
            </div>
            <div style={{ marginBottom: 14 }}>
              <label style={labelStyle}>Naam kantoor</label>
              <input value={editOffice.business_name ?? ''} onChange={e => setEditOffice({ ...editOffice, business_name: e.target.value })} style={inputStyle} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 16px' }}>
              <div style={{ marginBottom: 14 }}>
                <label style={labelStyle}>Provincie</label>
                <select value={editOffice.province ?? ''} onChange={e => setEditOffice({ ...editOffice, province: e.target.value })} style={inputStyle}>
                  {Object.entries(PROVINCES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </div>
              <div style={{ marginBottom: 14 }}>
                <label style={labelStyle}>Tweede provincie <span style={{ color: '#8A9588', fontWeight: 400, fontSize: 11, textTransform: 'none' }}>(optioneel)</span></label>
                <select value={editOffice.province_2 ?? ''} onChange={e => setEditOffice({ ...editOffice, province_2: e.target.value || null })} style={inputStyle}>
                  <option value="">— Geen —</option>
                  {Object.entries(PROVINCES).filter(([k]) => k !== editOffice.province).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 16px' }}>
              <div style={{ marginBottom: 14 }}>
                <label style={labelStyle}>Telefoon</label>
                <input value={editOffice.phone ?? ''} onChange={e => setEditOffice({ ...editOffice, phone: e.target.value || null })} placeholder="+32 3 000 00 00" style={inputStyle} />
              </div>
              <div style={{ marginBottom: 14 }}>
                <label style={labelStyle}>Adres kantoor</label>
                <input value={editOffice.office_address ?? ''} onChange={e => setEditOffice({ ...editOffice, office_address: e.target.value || null })} placeholder="Kerkstraat 1, 3500 Hasselt" style={inputStyle} />
              </div>
            </div>
            <div style={{ marginBottom: 14 }}>
              <label style={labelStyle}>Website</label>
              <input value={editOffice.website ?? ''} onChange={e => setEditOffice({ ...editOffice, website: e.target.value || null })} placeholder="https://www.bedrijf.be" style={inputStyle} />
            </div>

            {editOffice.orgHasOwnDesc && editOffice.orgHasDeal2 && (
              <div style={{ marginBottom: 14 }}>
                <label style={labelStyle}>Aanbod deal 2{editOffice.orgDeal2Name ? ` — ${editOffice.orgDeal2Name}` : ''}</label>
                <textarea rows={3} value={editOffice.deal2_description ?? ''} onChange={e => setEditOffice({ ...editOffice, deal2_description: e.target.value || null })} style={{ ...inputStyle, resize: 'vertical' } as React.CSSProperties} />
              </div>
            )}
            {editOffice.orgHasOwnDesc && (
              <>
                <p style={{ fontSize: 11, fontWeight: 700, color: '#2A3D2E', textTransform: 'uppercase', letterSpacing: 1, margin: '16px 0 12px', borderBottom: '1px solid #D8D0C0', paddingBottom: 8 }}>Aanbod</p>
                <div style={{ marginBottom: 14 }}>
                  <label style={labelStyle}>Aanbodtekst voor klanten</label>
                  <textarea rows={3} value={editOffice.discount_description ?? ''} onChange={e => setEditOffice({ ...editOffice, discount_description: e.target.value || null })} style={{ ...inputStyle, resize: 'vertical' } as React.CSSProperties} />
                </div>
              </>
            )}

            {editOffice.orgHasOwnBilling && (
              <>
                <p style={{ fontSize: 11, fontWeight: 700, color: '#2A3D2E', textTransform: 'uppercase', letterSpacing: 1, margin: '16px 0 12px', borderBottom: '1px solid #D8D0C0', paddingBottom: 8 }}>Facturatie kantoor</p>
                <div style={{ display: 'grid', gridTemplateColumns: editOffice.orgHasDeal2 ? '1fr 1fr' : '1fr', gap: '0 16px', marginBottom: 14 }}>
                  <div>
                    <label style={labelStyle}>{editOffice.orgHasDeal2 ? `Tarief deal 1 (€)${editOffice.orgDeal1Name ? ` — ${editOffice.orgDeal1Name}` : ''}` : 'Tarief per klant (€)'}</label>
                    <input type="number" min={0} step="0.01" value={editOffice.fee_per_customer ?? ''} onChange={e => setEditOffice({ ...editOffice, fee_per_customer: e.target.value ? parseFloat(e.target.value) : null })} style={inputStyle} />
                  </div>
                  {editOffice.orgHasDeal2 && (
                    <div>
                      <label style={labelStyle}>{`Tarief deal 2 (€)${editOffice.orgDeal2Name ? ` — ${editOffice.orgDeal2Name}` : ''}`}</label>
                      <input type="number" min={0} step="0.01" value={editOffice.deal2_fee ?? ''} onChange={e => setEditOffice({ ...editOffice, deal2_fee: e.target.value ? parseFloat(e.target.value) : null })} style={inputStyle} />
                    </div>
                  )}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 16px' }}>
                  <div style={{ marginBottom: 14 }}>
                    <label style={labelStyle}>BTW-nummer</label>
                    <input value={editOffice.vat_number ?? ''} onChange={e => setEditOffice({ ...editOffice, vat_number: e.target.value || null })} placeholder="BE0123.456.789" style={inputStyle} />
                  </div>
                  <div style={{ marginBottom: 14 }}>
                    <label style={labelStyle}>Facturatieadres</label>
                    <input value={editOffice.billing_address ?? ''} onChange={e => setEditOffice({ ...editOffice, billing_address: e.target.value || null })} style={inputStyle} />
                  </div>
                </div>
              </>
            )}

            <p style={{ fontSize: 11, fontWeight: 700, color: '#2A3D2E', textTransform: 'uppercase', letterSpacing: 1, margin: '16px 0 12px', borderBottom: '1px solid #D8D0C0', paddingBottom: 8 }}>Intern</p>
            <div style={{ marginBottom: 14 }}>
              <label style={labelStyle}>Notities (intern)</label>
              <textarea rows={2} value={editOffice.notes ?? ''} onChange={e => setEditOffice({ ...editOffice, notes: e.target.value || null })} style={{ ...inputStyle, resize: 'vertical' } as React.CSSProperties} />
            </div>
            <div style={{ marginBottom: 14 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 14, color: '#3A3A33' }}>
                <input type="checkbox" checked={editOffice.is_active} onChange={e => setEditOffice({ ...editOffice, is_active: e.target.checked })} style={{ width: 16, height: 16, accentColor: '#2A3D2E' }} />
                Kantoor actief
              </label>
            </div>
            <div style={{ marginBottom: 20 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 14, color: '#3A3A33' }}>
                <input type="checkbox" checked={editOffice.show_name ?? true} onChange={e => setEditOffice({ ...editOffice, show_name: e.target.checked })} style={{ width: 16, height: 16, accentColor: '#2A3D2E' }} />
                Naam contactpersoon vermelden in codeboek
              </label>
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <button onClick={handleSaveOffice} disabled={editOfficeLoading} style={{ flex: 1, padding: '12px', background: editOfficeLoading ? '#8A9588' : '#2A3D2E', color: '#fff', border: 'none', borderRadius: 8, fontSize: 14, fontWeight: 600, cursor: editOfficeLoading ? 'not-allowed' : 'pointer', fontFamily: 'inherit' }}>
                {editOfficeLoading ? 'Opslaan…' : 'Opslaan'}
              </button>
              <button onClick={() => setEditOffice(null)} style={{ padding: '12px 20px', background: 'transparent', border: '1px solid #D8D0C0', borderRadius: 8, fontSize: 14, cursor: 'pointer', fontFamily: 'inherit', color: '#6E6B62' }}>
                Annuleren
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL: ORGANISATIE BEWERKEN ── */}
      {editOrg && (
        <div
          onClick={(e) => { if (e.target === e.currentTarget) setEditOrg(null) }}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}
        >
          <div style={{ background: '#FBF8F2', borderRadius: 16, padding: '32px', width: '100%', maxWidth: 540, position: 'relative', maxHeight: '90vh', overflowY: 'auto' }}>
            <button onClick={() => setEditOrg(null)} style={{ position: 'absolute', top: 16, right: 16, background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', color: '#6E6B62', lineHeight: 1 }}>✕</button>
            <h3 style={{ fontFamily: 'Georgia, serif', fontSize: 20, color: '#1A1A17', marginBottom: 20 }}>Organisatie bewerken — {editOrg.business_name}</h3>
            <form onSubmit={handleSaveOrg}>
              <label style={labelStyle}>{editOrg.has_deal2 ? 'Aanbod tekst deal 1' : 'Aanbod tekst'}</label>
              <textarea rows={3} value={editOrg.discount_description} onChange={e => setEditOrg(o => o ? { ...o, discount_description: e.target.value } : o)} style={{ ...inputStyle, resize: 'vertical' } as React.CSSProperties} />
              <div style={{ display: 'grid', gridTemplateColumns: editOrg.has_deal2 ? '1fr 1fr' : '1fr', gap: '0 16px' }}>
                <div>
                  <label style={labelStyle}>{editOrg.has_deal2 ? 'Tariefprijs deal 1 (€)' : 'Tariefprijs per klant (€)'}</label>
                  <input type="number" step="0.01" min={0} value={editOrg.fee_per_customer} onChange={e => setEditOrg(o => o ? { ...o, fee_per_customer: parseFloat(e.target.value) || 0 } : o)} style={inputStyle} />
                </div>
                {editOrg.has_deal2 && (
                  <div>
                    <label style={labelStyle}>Tariefprijs deal 2 (€)</label>
                    <input type="number" step="0.01" min={0} value={editOrg.deal2_fee ?? ''} onChange={e => setEditOrg(o => o ? { ...o, deal2_fee: parseFloat(e.target.value) || null } : o)} style={inputStyle} />
                  </div>
                )}
              </div>
              {/* Tweede deal toggle + velden */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12, marginTop: 4 }}>
                <input type="checkbox" id="org_has_deal2" checked={editOrg.has_deal2} onChange={e => setEditOrg(o => o ? { ...o, has_deal2: e.target.checked } : o)} style={{ width: 18, height: 18, accentColor: '#2A3D2E' }} />
                <label htmlFor="org_has_deal2" style={{ fontSize: 14, color: '#1A1A17', cursor: 'pointer' }}>Twee aparte deals (bv. eenmanszaak vs. vennootschap)</label>
              </div>
              {editOrg.has_deal2 && (
                <div style={{ background: '#F1ECE0', border: '1px solid #D8D0C0', borderRadius: 8, padding: '14px 16px', marginBottom: 12 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 16px' }}>
                    <div style={{ marginBottom: 12 }}>
                      <label style={labelStyle}>Naam deal 1 (optioneel)</label>
                      <input type="text" value={editOrg.deal1_name ?? ''} onChange={e => setEditOrg(o => o ? { ...o, deal1_name: e.target.value || null } : o)} placeholder="Bv. Eenmanszaak" style={inputStyle} />
                    </div>
                    <div style={{ marginBottom: 12 }}>
                      <label style={labelStyle}>Naam deal 2 (optioneel)</label>
                      <input type="text" value={editOrg.deal2_name ?? ''} onChange={e => setEditOrg(o => o ? { ...o, deal2_name: e.target.value || null } : o)} placeholder="Bv. Vennootschap" style={inputStyle} />
                    </div>
                  </div>
                  <div style={{ marginBottom: 0 }}>
                    <label style={labelStyle}>Aanbod tekst deal 2</label>
                    <textarea rows={3} value={editOrg.deal2_description ?? ''} onChange={e => setEditOrg(o => o ? { ...o, deal2_description: e.target.value || null } : o)} style={{ ...inputStyle, resize: 'vertical' } as React.CSSProperties} />
                  </div>
                </div>
              )}
              <label style={labelStyle}>BTW-nummer</label>
              <input type="text" value={editOrg.vat_number ?? ''} onChange={e => setEditOrg(o => o ? { ...o, vat_number: e.target.value } : o)} style={inputStyle} />
              <label style={labelStyle}>Facturatieadres</label>
              <input type="text" value={editOrg.billing_address ?? ''} onChange={e => setEditOrg(o => o ? { ...o, billing_address: e.target.value } : o)} style={inputStyle} />
              <label style={labelStyle}>Notities (intern)</label>
              <textarea rows={2} value={editOrg.notes ?? ''} onChange={e => setEditOrg(o => o ? { ...o, notes: e.target.value } : o)} style={{ ...inputStyle, resize: 'vertical' } as React.CSSProperties} />
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                <input type="checkbox" id="bundle_inv" checked={editOrg.bundle_invoicing} onChange={e => setEditOrg(o => o ? { ...o, bundle_invoicing: e.target.checked } : o)} style={{ width: 18, height: 18 }} />
                <label htmlFor="bundle_inv" style={{ fontSize: 14, color: '#1A1A17', cursor: 'pointer' }}>Facturatie bundelen (alle kantoren → org)</label>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
                <input type="checkbox" id="org_show_name" checked={editOrg.show_name ?? true} onChange={e => setEditOrg(o => o ? { ...o, show_name: e.target.checked } : o)} style={{ width: 18, height: 18, accentColor: '#2A3D2E' }} />
                <label htmlFor="org_show_name" style={{ fontSize: 14, color: '#1A1A17', cursor: 'pointer' }}>Naam contactpersoon vermelden in codeboek</label>
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button type="submit" disabled={editOrgLoading} style={{ background: editOrgLoading ? '#8A9588' : '#2A3D2E', color: '#fff', border: 'none', borderRadius: 8, padding: '10px 20px', fontSize: 14, fontWeight: 600, cursor: editOrgLoading ? 'not-allowed' : 'pointer', fontFamily: 'inherit' }}>
                  {editOrgLoading ? 'Opslaan…' : 'Opslaan'}
                </button>
                <button type="button" onClick={() => setEditOrg(null)} style={{ background: 'transparent', border: '1px solid #D8D0C0', borderRadius: 8, padding: '10px 20px', fontSize: 14, cursor: 'pointer', fontFamily: 'inherit', color: '#6E6B62' }}>
                  Annuleer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL: PARTNER VERWIJDEREN ── */}
      {deleteConfirm && (
        <div
          onClick={(e) => { if (e.target === e.currentTarget) setDeleteConfirm(null) }}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}
        >
          <div style={{ background: '#FBF8F2', borderRadius: 16, padding: '32px', width: '100%', maxWidth: 420, position: 'relative' }}>
            <button onClick={() => setDeleteConfirm(null)} style={{ position: 'absolute', top: 16, right: 16, background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', color: '#6E6B62', lineHeight: 1 }}>✕</button>
            <h3 style={{ fontFamily: 'Georgia, serif', fontSize: 18, color: '#1A1A17', marginBottom: 8 }}>Partner verwijderen</h3>
            <p style={{ fontSize: 14, color: '#3A3A33', marginBottom: 6 }}>
              Je staat op het punt <strong>{deleteConfirm.business_name}</strong> ({deleteConfirm.name}) permanent te verwijderen.
            </p>
            <p style={{ fontSize: 13, color: '#B65436', marginBottom: 24, background: '#FEE9E7', border: '1px solid #F5C6C0', borderRadius: 8, padding: '10px 14px' }}>
              Dit verwijdert ook alle bijhorende partnerscodes uit de database. Dit kan <strong>niet ongedaan</strong> gemaakt worden.
            </p>
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                onClick={handleDeletePartner}
                disabled={deleteLoading}
                style={{ background: '#c0392b', color: '#fff', border: 'none', borderRadius: 8, padding: '10px 20px', fontSize: 14, fontWeight: 600, cursor: deleteLoading ? 'not-allowed' : 'pointer', fontFamily: 'inherit' }}
              >
                {deleteLoading ? 'Verwijderen…' : 'Ja, verwijder definitief'}
              </button>
              <button onClick={() => setDeleteConfirm(null)} style={{ background: 'transparent', border: '1px solid #D8D0C0', borderRadius: 8, padding: '10px 20px', fontSize: 14, cursor: 'pointer', fontFamily: 'inherit', color: '#6E6B62' }}>
                Annuleer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL: INFLUENCER DEACTIVEREN ── */}
      {deleteInfluencerConfirm && (
        <div
          onClick={(e) => { if (e.target === e.currentTarget) setDeleteInfluencerConfirm(null) }}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}
        >
          <div style={{ background: '#FBF8F2', borderRadius: 16, padding: '32px', width: '100%', maxWidth: 460, position: 'relative' }}>
            <button onClick={() => setDeleteInfluencerConfirm(null)} style={{ position: 'absolute', top: 16, right: 16, background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', color: '#6E6B62', lineHeight: 1 }}>✕</button>
            <h3 style={{ fontFamily: 'Georgia, serif', fontSize: 18, color: '#1A1A17', marginBottom: 8 }}>Influencer deactiveren</h3>
            <p style={{ fontSize: 14, color: '#3A3A33', marginBottom: 6 }}>
              Je staat op het punt <strong>{deleteInfluencerConfirm.name}</strong> ({deleteInfluencerConfirm.discount_code}) te deactiveren.
            </p>
            <div style={{ fontSize: 13, color: '#3A3A33', background: '#FEF3E2', border: '1px solid #E8D08A', borderRadius: 8, padding: '12px 14px', marginBottom: 20 }}>
              <strong>Wat er gebeurt:</strong>
              <ul style={{ marginTop: 8, paddingLeft: 18, lineHeight: 1.7 }}>
                <li>De kortingscode blijft nog <strong>3 maanden</strong> actief voor aankopen</li>
                <li>Het influencer portaal blijft toegankelijk voor <strong>3 maanden</strong></li>
                <li>Na 3 maanden werkt de code niet meer en is het portaal geblokkeerd</li>
                <li>Historiek en uitbetalingsoverzicht blijft zichtbaar in admin</li>
              </ul>
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                onClick={handleDeactivateInfluencer}
                disabled={deleteInfluencerLoading}
                style={{ background: '#B65436', color: '#fff', border: 'none', borderRadius: 8, padding: '10px 20px', fontSize: 14, fontWeight: 600, cursor: deleteInfluencerLoading ? 'not-allowed' : 'pointer', fontFamily: 'inherit' }}
              >
                {deleteInfluencerLoading ? 'Deactiveren…' : 'Deactiveren bevestigen'}
              </button>
              <button onClick={() => setDeleteInfluencerConfirm(null)} style={{ background: 'transparent', border: '1px solid #D8D0C0', borderRadius: 8, padding: '10px 20px', fontSize: 14, cursor: 'pointer', fontFamily: 'inherit', color: '#6E6B62' }}>
                Annuleer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL: BESTELLING BEWERKEN ── */}
      {editOrder && (
        <div
          onClick={(e) => { if (e.target === e.currentTarget) setEditOrder(null) }}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}
        >
          <div style={{ background: '#FBF8F2', borderRadius: 16, padding: '32px', width: '100%', maxWidth: 440, position: 'relative' }}>
            <button onClick={() => setEditOrder(null)} style={{ position: 'absolute', top: 16, right: 16, background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', color: '#6E6B62', lineHeight: 1 }}>✕</button>
            <h3 style={{ fontFamily: 'Georgia, serif', fontSize: 18, color: '#1A1A17', marginBottom: 4 }}>Bestelling bewerken</h3>
            <p style={{ fontSize: 13, color: '#6E6B62', marginBottom: 24 }}>{editOrder.name}</p>
            <form onSubmit={handleSaveOrder}>
              <label style={labelStyle}>Status</label>
              <select
                value={editOrder.status}
                onChange={e => setEditOrder({ ...editOrder, status: e.target.value })}
                style={inputStyle}
              >
                <option value="pending">In afwachting</option>
                <option value="paid">Betaald</option>
                <option value="refunded">Terugbetaald</option>
                <option value="failed">Mislukt</option>
              </select>
              <label style={labelStyle}>Bedrag (€)</label>
              <input
                type="text"
                value={editOrder.amount_euros}
                onChange={e => setEditOrder({ ...editOrder, amount_euros: e.target.value })}
                placeholder="50,00"
                style={inputStyle}
              />
              <p style={{ fontSize: 12, color: '#8A9588', marginBottom: 16, marginTop: -8 }}>
                Dit past enkel het bedrag in de administratie aan — de Mollie-betaling zelf wijzigt niet.
              </p>
              {editOrderError && <p style={{ color: '#B65436', fontSize: 13, marginBottom: 12 }}>{editOrderError}</p>}
              <div style={{ display: 'flex', gap: 10 }}>
                <button type="submit" disabled={editOrderLoading} style={{ background: '#2A3D2E', color: '#fff', border: 'none', borderRadius: 8, padding: '10px 20px', fontSize: 14, fontWeight: 600, cursor: editOrderLoading ? 'not-allowed' : 'pointer', fontFamily: 'inherit' }}>
                  {editOrderLoading ? 'Opslaan…' : 'Opslaan ✓'}
                </button>
                <button type="button" onClick={() => setEditOrder(null)} style={{ background: 'transparent', border: '1px solid #D8D0C0', borderRadius: 8, padding: '10px 20px', fontSize: 14, cursor: 'pointer', fontFamily: 'inherit', color: '#6E6B62' }}>
                  Annuleer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
