import type { CoordinatesConfig } from "@/lib/pdf/coordinates"
import type {
  DRIVER_TYPES,
  INTAKE_CHANNELS,
  SIGNER_RELATIONS,
  TRIP_MODALITIES,
  TRIP_STATUSES,
} from "@/lib/constants"
import type { EmailIntakeStatus, ParsedTripFields } from "@/lib/email/schema"

export type DriverType = (typeof DRIVER_TYPES)[number]
export type TripStatus = (typeof TRIP_STATUSES)[number]
export type SignerRelation = (typeof SIGNER_RELATIONS)[number]
export type IntakeChannel = (typeof INTAKE_CHANNELS)[number]
export type TripModality = (typeof TRIP_MODALITIES)[number]

export type Art = {
  id: string
  name: string
  cuit: string | null
  inbound_emails: string[]
  template_pdf_url: string | null
  coordinates_config: CoordinatesConfig
  created_at: string
}

export type Driver = {
  id: string
  name: string
  type: DriverType
  phone: string | null
  active: boolean
  /** Token del portal instalable /chofer/{access_token}. */
  access_token: string
}

export type Trip = {
  id: string
  token: string
  art_id: string
  driver_id: string | null
  patient_name: string
  patient_dni: string | null
  patient_phone: string | null
  claim_number: string | null
  order_number: string | null
  return_order_number: string | null
  include_item: boolean
  trip_modality: TripModality
  origin_address: string
  destination_address: string
  intermediate_address: string | null
  scheduled_at: string
  return_at: string | null
  status: TripStatus
  trip_revision: number
  driver_received_at: string | null
  signer_name: string | null
  signer_dni: string | null
  signer_relation: SignerRelation | null
  signed_at: string | null
  gps_coords: string | null
  signed_pdf_url: string | null
  canal_ingreso: IntakeChannel
  created_at: string
}

export type EmailIntake = {
  id: string
  idempotency_key: string
  message_id: string | null
  from_email: string | null
  from_name: string | null
  subject: string | null
  body_text: string | null
  body_html: string | null
  received_at: string | null
  status: EmailIntakeStatus
  parsed_fields: ParsedTripFields & Record<string, unknown>
  issues: string[]
  art_id: string | null
  trip_id: string | null
  raw_payload: Record<string, unknown> | null
  created_at: string
  updated_at: string
}

export type Database = {
  public: {
    Tables: {
      arts: {
        Row: Art & { company_id: string }
        Insert: {
          id?: string
          name: string
          cuit?: string | null
          inbound_emails?: string[]
          template_pdf_url?: string | null
          coordinates_config?: CoordinatesConfig
          created_at?: string
        }
        Update: {
          id?: string
          name?: string
          cuit?: string | null
          inbound_emails?: string[]
          template_pdf_url?: string | null
          coordinates_config?: CoordinatesConfig
          created_at?: string
        }
        Relationships: []
      }
      drivers: {
        Row: Driver & { company_id: string }
        Insert: {
          id?: string
          name: string
          type: DriverType
          phone?: string | null
          active?: boolean
          access_token?: string
        }
        Update: {
          id?: string
          name?: string
          type?: DriverType
          phone?: string | null
          active?: boolean
          access_token?: string
        }
        Relationships: []
      }
      trips: {
        Row: Trip & { company_id: string }
        Insert: {
          company_id?: string
          id?: string
          token?: string
          art_id: string
          driver_id?: string | null
          patient_name: string
          patient_dni?: string | null
          patient_phone?: string | null
          claim_number?: string | null
          order_number?: string | null
          return_order_number?: string | null
          include_item?: boolean
          trip_modality?: TripModality
          origin_address: string
          destination_address: string
          intermediate_address?: string | null
          scheduled_at: string
          return_at?: string | null
          status?: TripStatus
          trip_revision?: number
          driver_received_at?: string | null
          signer_name?: string | null
          signer_dni?: string | null
          signer_relation?: SignerRelation | null
          signed_at?: string | null
          gps_coords?: string | null
          signed_pdf_url?: string | null
          canal_ingreso?: IntakeChannel
          created_at?: string
        }
        Update: {
          id?: string
          token?: string
          art_id?: string
          driver_id?: string | null
          patient_name?: string
          patient_dni?: string | null
          patient_phone?: string | null
          claim_number?: string | null
          order_number?: string | null
          return_order_number?: string | null
          include_item?: boolean
          trip_modality?: TripModality
          origin_address?: string
          destination_address?: string
          intermediate_address?: string | null
          scheduled_at?: string
          return_at?: string | null
          status?: TripStatus
          trip_revision?: number
          driver_received_at?: string | null
          signer_name?: string | null
          signer_dni?: string | null
          signer_relation?: SignerRelation | null
          signed_at?: string | null
          gps_coords?: string | null
          signed_pdf_url?: string | null
          canal_ingreso?: IntakeChannel
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "trips_art_id_fkey"
            columns: ["company_id", "art_id"]
            isOneToOne: false
            referencedRelation: "arts"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "trips_driver_id_fkey"
            columns: ["company_id", "driver_id"]
            isOneToOne: false
            referencedRelation: "drivers"
            referencedColumns: ["company_id", "id"]
          },
        ]
      }
      email_intakes: {
        Row: EmailIntake & { company_id: string }
        Insert: {
          company_id?: string
          id?: string
          idempotency_key: string
          message_id?: string | null
          from_email?: string | null
          from_name?: string | null
          subject?: string | null
          body_text?: string | null
          body_html?: string | null
          received_at?: string | null
          status?: EmailIntakeStatus
          parsed_fields?: ParsedTripFields & Record<string, unknown>
          issues?: string[]
          art_id?: string | null
          trip_id?: string | null
          raw_payload?: Record<string, unknown> | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          idempotency_key?: string
          message_id?: string | null
          from_email?: string | null
          from_name?: string | null
          subject?: string | null
          body_text?: string | null
          body_html?: string | null
          received_at?: string | null
          status?: EmailIntakeStatus
          parsed_fields?: ParsedTripFields & Record<string, unknown>
          issues?: string[]
          art_id?: string | null
          trip_id?: string | null
          raw_payload?: Record<string, unknown> | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_intakes_art_id_fkey"
            columns: ["company_id", "art_id"]
            isOneToOne: false
            referencedRelation: "arts"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "email_intakes_trip_id_fkey"
            columns: ["company_id", "trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["company_id", "id"]
          },
        ]
      }
    }
    Views: Record<string, never>
    Functions: {
      confirm_driver_trip_receipt: {
        Args: { driver_access: string; trip_access: string; expected_revision: number }
        Returns: string | null
      }
      current_company_id: { Args: Record<string, never>; Returns: string | null }
      current_company_name: { Args: Record<string, never>; Returns: string | null }
      claim_company_invitation: { Args: Record<string, never>; Returns: string | null }
      prepare_company_invitation: {
        Args: { company_name: string; admin_email: string }
        Returns: boolean
      }
    }
    Enums: {
      driver_type: DriverType
      trip_status: TripStatus
      signer_relation: SignerRelation
      canal_ingreso: IntakeChannel
      email_intake_status: EmailIntakeStatus
    }
    CompositeTypes: Record<string, never>
  }
}
