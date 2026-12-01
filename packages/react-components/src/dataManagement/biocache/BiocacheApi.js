import env from '../../../.env.json';
const TAXONOMIC_RANKS = ['kingdom', 'phylum', 'class', 'order', 'family', 'genus', 'species'];

class BiocacheApi {
  constructor({ baseUrl } = {}) {
    this.baseUrl = (baseUrl || env?.BIOCACHE_SERVICE_URL || 'https://biocache-ws.ala.org.au/ws').replace(/\/$/, '');
  }

  /**
   * Returns a promise that resolves to an object with taxonomic coverage for the given event and dataset,
   * Formatted as:
   *  [
   *    "kingdom": [
   *      {
   *        "count": 1,
   *         "key": "Animalia"
   *       }
   *     ],
   *     "phylum": [
   *        {
   *          "count": 4,
   *          "key": "Chordata"
   *         }
   *      ],
   *      "order": [
   *         {
   *            "count": 3,
   *            "key": "Diprotodontia"
   *          }
   *      ]
   *   ]
   * @param eventType - one of: Survey, Project, SiteVisit, Find, Deployment, Trigger, Event, Accession, SubSample, Treatment
   * @param eventID
   * @param datasetKey
   * @returns {Promise<{}|*>}
   */
  async collectTaxonomicCoverage({ eventType, datasetKey, eventID = undefined } = {} ) {
    if (eventType && eventType.toLowerCase() === 'project' && eventID) {
        return collectProjectTaxonomicCoverage(eventID, datasetKey);
    }
    const facetsParam = TAXONOMIC_RANKS.map(rank => `facets=${encodeURIComponent(rank)}`).join('&');
    let url = `${this.baseUrl}/occurrences/facets?fq=dataResourceUid:${encodeURIComponent(datasetKey)}&${facetsParam}&pageSize=0&facet=on&flimit=-1`;

    if ( eventType && eventID) {
      switch (eventType) {
        case 'Survey':
          url = `${url}&fq=surveyID:${encodeURIComponent(eventID)}`;
          break;
        case 'Project':
          url = `${url}&fq=projectID:${encodeURIComponent(eventID)}`;
          break;
        // SiteVisit,Find,Deployment,Trigger,Event,Accession,SubSample are all confirmed as Event in biocache
          // todo TBC: No data in biocache: Treatment
        default:
          url = `${url}&fq=eventID:${encodeURIComponent(eventID)}`;
          break;
      }
    }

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

  async collectTaxonomicCoverageForLocationID({ locationID, year=undefined, month=undefined, datasetID = undefined } = {} ) {
    const facetsParam = TAXONOMIC_RANKS.map(rank => `facets=${encodeURIComponent(rank)}`).join('&');
    let url = `${this.baseUrl}/occurrences/facets?fq=locationID:${locationID}&${facetsParam}&pageSize=0&facet=on&flimit=-1`;
    if (year) {
      url = `${url}&fq=year:${year}`;
    }
    if (month) {
      url = `${url}&fq=month:${month}`;
    }
    if (datasetID) {
      url = `${url}&fq=dataResourceUid:${datasetID}`;
    }
    const response = await fetch(url, { method: 'GET' });
    if (!response.ok) {
      throw new Error(`Biocache taxonomic coverage for location: ${locationID} request failed: ${response.status}`);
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

/**
 * todo: There are no records of 'Project' eventType exists in Biocache.
 * 
 * @NotImplemented
 * @param projectID
 * @param datasetKey
 * @returns {Promise<void>}
 */
async function collectProjectTaxonomicCoverage(projectID, datasetKey) {

}

export default BiocacheApi;
