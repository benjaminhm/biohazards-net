/**
 * Surface Area Cleaning Quote → House Survey.
 * The quote sets the rate and the estimated rooms. The survey is the measured area.
 */

import type { AssessmentData } from '@/lib/types'
import {
  newHouseSurveyAdjustment,
  newHouseSurveyArea,
  normalizeHouseSurvey,
  rectangularSurveyLegs,
  type HouseSurveyArea,
  type HouseSurveyCapture,
} from '@/lib/houseSurvey'
import type { FixedChargeDefaults } from '@/lib/fixedCharges'
import {
  normalizeSurfaceAreaCleaningCapture,
  pricedRoomSurface,
  quotedSquareMetres,
  roomSurfaceArea,
  surfaceAreaCaptureFigures,
  type SurfaceAreaRoom,
} from '@/lib/surfaceAreaCleaningQuote'

export interface QuoteSurveyRoom {
  name: string
  length_m: number
  width_m: number
  height_m: number
  quoted_m2: number
}

export interface QuoteSurveyLink {
  /** Ex GST rate per square metre on the quote. Null when the quote has no rate. */
  rate_per_m2: number | null
  /** Square metres on the quote, from the rooms or the typed total. */
  quoted_m2: number | null
  exclude_ceiling: boolean
  /** Rooms with all three dimensions. */
  rooms: QuoteSurveyRoom[]
  /** Labour and call-out fee for blank survey fields. A waived call-out is 0. */
  charges: FixedChargeDefaults
}

export function quoteSurveyLink(ad: AssessmentData | null | undefined): QuoteSurveyLink | null {
  if (!ad?.surface_area_cleaning_quote) return null
  const quote = normalizeSurfaceAreaCleaningCapture(ad.surface_area_cleaning_quote)
  const rate = quote.rate_per_m2 != null && quote.rate_per_m2 > 0 ? quote.rate_per_m2 : null
  const quoted = quotedSquareMetres(quote)
  const rooms = (quote.rooms ?? []).flatMap((room: SurfaceAreaRoom, index): QuoteSurveyRoom[] => {
    const measure = pricedRoomSurface(room, quote.exclude_ceiling)
    if (!measure || room.length_m == null || room.width_m == null || room.height_m == null) return []
    return [{
      name: room.name.trim() || `Room ${index + 1}`,
      length_m: room.length_m,
      width_m: room.width_m,
      height_m: room.height_m,
      quoted_m2: measure.total,
    }]
  })
  const figures = surfaceAreaCaptureFigures(quote)
  const hasCharges = figures.labour_amount > 0 || figures.mobilisation_fee > 0 || quote.mobilisation_waived
  if (rate == null && (quoted == null || quoted <= 0) && rooms.length === 0 && !hasCharges) return null
  return {
    rate_per_m2: rate,
    quoted_m2: quoted != null && quoted > 0 ? quoted : null,
    exclude_ceiling: quote.exclude_ceiling,
    rooms,
    charges: {
      labour_days: figures.labour_days,
      rate_per_labour_day: figures.rate_per_labour_day,
      mobilisation_fee: quote.mobilisation_waived ? 0 : figures.mobilisation_fee,
    },
  }
}

/** A blank survey rate follows the quote. A typed rate stays. */
export function effectiveSurveyRate(survey: Pick<HouseSurveyCapture, 'price_per_m2'>, link: QuoteSurveyLink | null): number | null {
  return survey.price_per_m2 ?? link?.rate_per_m2 ?? null
}

/** Survey as stored, with a blank rate taken from the quote. For documents and the statement. */
export function houseSurveyWithQuote(ad: AssessmentData | null | undefined): HouseSurveyCapture {
  const survey = normalizeHouseSurvey(ad?.house_survey)
  return { ...survey, price_per_m2: effectiveSurveyRate(survey, quoteSurveyLink(ad)) }
}

/** One rectangle per quoted room, walked clockwise. The ceiling is excluded when the quote left it out. */
export function surveyAreasFromQuoteRooms(link: QuoteSurveyLink): HouseSurveyArea[] {
  return link.rooms.map(room => {
    const legs = rectangularSurveyLegs(room.length_m, room.width_m)
    const ceiling = roomSurfaceArea(room)?.ceiling ?? null
    const adjustments = link.exclude_ceiling && ceiling != null
      ? [{
          ...newHouseSurveyAdjustment(),
          length_m: room.length_m,
          width_m: room.width_m,
          area_m2: ceiling,
          surface: 'ceiling' as const,
          description: 'Ceiling not cleaned',
        }]
      : []
    return {
      ...newHouseSurveyArea(),
      title: room.name,
      height_m: room.height_m,
      legs,
      adjustments,
    }
  })
}

/**
 * Survey areas from the SACQ: rectangular rooms when the quote has rooms,
 * otherwise a single area carrying the quote's typed estimated m² so it flows
 * into the survey total and Statement of Accounts directly.
 */
export function surveyAreasFromQuote(link: QuoteSurveyLink): HouseSurveyArea[] {
  if (link.rooms.length > 0) return surveyAreasFromQuoteRooms(link)
  if (link.quoted_m2 != null && link.quoted_m2 > 0) {
    return [{
      ...newHouseSurveyArea(),
      title: 'Surface area (from SACQ)',
      description: 'Loaded from Surface Area Cleaning Quote estimated m².',
      adjustments: [{
        ...newHouseSurveyAdjustment(),
        area_m2: link.quoted_m2,
        effect: 'add',
        surface: 'floor',
        description: 'SACQ estimated surface area',
      }],
    }]
  }
  return []
}

/** Nothing measured yet: no area has a title, wall length, or m² adjustment. */
export function surveyIsBlank(survey: Pick<HouseSurveyCapture, 'areas' | 'price_per_m2'>): boolean {
  return survey.areas.every(area =>
    !area.title.trim()
    && area.legs.every(leg => leg.length_m == null)
    && (area.adjustments ?? []).every(adj => adj.area_m2 == null && adj.length_m == null && adj.width_m == null),
  )
}
