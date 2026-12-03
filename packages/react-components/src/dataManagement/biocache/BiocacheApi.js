import env from '../../../.env.json';
const TAXONOMIC_RANKS = ['kingdom', 'phylum', 'class', 'order', 'family', 'genus', 'species'];

class BiocacheApi {
  constructor({ baseUrl } = {}) {
    this.baseUrl = (baseUrl || env?.BIOCACHE_SERVICE_URL || 'https://biocache-ws.ala.org.au/ws').replace(/\/$/, '');
  }

  async collectTaxonomicCoverageForEvent({ event } = {}) {
    if (!event) return {};

    if (event.eventType === 'SiteVisit' && event.locationID) {
      return this.collectTaxonomicCoverageForLocationID({ locationID: event.locationID });
    } else {
      return this.collectTaxonomicCoverage({ eventType: event.eventType, eventID: event.eventID, datasetKey: event.datasetKey });
    }
  }

  /**
   * @param eventType - one of: Survey, Project, SiteVisit, Find, Deployment, Trigger, Event, Accession, SubSample, Treatment
   * @param eventID
   * @param datasetKey
   * @returns {Promise<{}|*>}
   */
  async collectTaxonomicCoverage({ eventType, datasetKey, eventID = undefined } = {}) {
    const filters = [];

    if (datasetKey) {
      filters.push({ key: 'dataResourceUid', value: datasetKey });
    }

    if (eventID) {
      // todo : confirming no occurrences linked with Treatment
      switch (eventType) {
        case 'Survey':
          filters.push({ key: 'surveyID', value: eventID });
          break;
        case 'Project':
        case 'Deployment':
          filters.push({ key: 'eventHierarchy', value: eventID });
          break;
        default:
          // Find, Deployment, Trigger, Trial, Event, Accession, SubSample are confirmed as Event in Biocache.
          filters.push({ key: 'eventID', value: eventID });
          break;
      }
    }

    return this.fetchTaxonomicCoverage(filters);
  }

  /**
   * The method separated from the core method is only for the Site tab,
   * since the site tab does not pass the event object, but locationID
   * @param locationID
   * @param year
   * @param month
   * @param datasetID
   * @returns {Promise<{}|*>}
   */
  async collectTaxonomicCoverageForLocationID({ locationID, year = undefined, month = undefined, datasetID = undefined } = {}) {
    const filters = [{ key: 'locationID', value: locationID }];

    if (year) filters.push({ key: 'year', value: year });
    if (month) filters.push({ key: 'month', value: month });
    if (datasetID) filters.push({ key: 'dataResourceUid', value: datasetID });

    return this.fetchTaxonomicCoverage(filters);
  }

  /**
      Returns a promise that resolves to an object with taxonomic coverage for the given event and dataset,
      Formatted as:
          [
            "kingdom": [
          {
            "count": 1,
            "key": "Animalia"
          }
          ],
      "phylum": [
        {
          "count": 4,
          "key": "Chordata"
        }
      ],
      "order": [
        {
          "count": 3,
          "key": "Diprotodontia"
        }
      ]
    ]
   **/
  async fetchTaxonomicCoverage(filters = []) {
    const facetsParam = TAXONOMIC_RANKS.map(rank => `facets=${encodeURIComponent(rank)}`).join('&');
    const filterParam = filters
      .filter(filter => filter?.key && filter?.value !== undefined && filter?.value !== null && filter?.value !== '')
      .map(filter => `fq=${encodeURIComponent(filter.key)}:${encodeURIComponent(filter.value)}`)
      .join('&');

    const url = `${this.baseUrl}/occurrences/facets?${filterParam ? `${filterParam}&` : ''}${facetsParam}&pageSize=0&facet=on&flimit=-1`;

    const response = await fetch(url, { method: 'GET' });
    if (!response.ok) {
      throw new Error(`Biocache taxonomic coverage request failed: ${response.status}`);
    }

    const payload = await response.json();
    if (!Array.isArray(payload)) return {};

    return payload.reduce((coverage, facet) => {
      const rank = (facet.fieldName || facet.field || facet.name || '').toLowerCase();
      if (!TAXONOMIC_RANKS.includes(rank)) return coverage;

      const values = facet.fieldResult || facet.values || facet.results || [];
      coverage[rank] = values.map(value => ({
        key: value.label || value.key || value.name,
        count: value.count ?? value.value ?? 0
      })).filter(value => value.key);
      return coverage;
    }, {});
  }
}


export default BiocacheApi;
