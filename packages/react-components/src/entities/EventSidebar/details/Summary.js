import React, { useEffect, useState} from 'react';
import {Summaries} from "./Summaries";
import {useQuery} from "../../../dataManagement/api";
import BiocacheApi from "../../../dataManagement/biocache";

const biocacheApi = new BiocacheApi();

export function Summary({
  event,
  setActiveEvent,
  addToSearch,
  addEventTypeToSearch,
  setTab,
  ...props
}) {
  const [showAll, setShowAll] = useState(false);
  /**
   * GBIFClassification has been removed from ALA pipeline, we need to use the Biocache API to get the taxonomic coverage
   */
  const[taxonomicCoverage, setTaxonomicCoverage] = useState(null);
  const { data, error, loading, load } = useQuery(FACET_BREAKDOWN, { lazyLoad: true });

  useEffect(() => {
    if (typeof event !== 'undefined' && typeof event.eventID !== 'undefined') {
      const predicate1 = {
        type: 'and',
        predicates: [
          {
            key: "eventHierarchy",
            type: "equals",
            value: event.eventID
          }
         ,{
          key:  "datasetKey",
          type: "equals",
          value: event.datasetKey
        }]
      }

      const predicate2 = {
        type: 'and',
        predicates: [
          {
            key: "eventHierarchy",
            type: "equals",
            value: event.eventID
          },
          {
            key: "measurementOrFactTypes",
            type: "isNotNull"
          }
          ,{
            key:  "datasetKey",
            type: "equals",
            value: event.datasetKey
          }]
      }

      const measurementDetailPredicate = {
        type: 'and',
        predicates: [
          {
            key: "eventHierarchy",
            type: "equals",
            value: event.eventID
          },
          {
            key: "measurementOrFactTypes",
            type: "isNotNull"
          },
          {
            key:  "datasetKey",
            type: "equals",
            value: event.datasetKey
          }]
      }
      load({ keepDataWhileLoading: true, variables: { predicate1: predicate1, predicate2: predicate2, measurementDetailPredicate: measurementDetailPredicate, limit: 10, offset: 0 } });
    }
  }, [event]);

  /*
   Shared by Event and Survey.
   */
  useEffect(() => {
    let cancelled = false;

    if (typeof event !== 'undefined' && typeof event.datasetKey !== 'undefined') {
      const eventType = event.eventType?.concept || 'Event';
      biocacheApi.collectTaxonomicCoverage({
        eventType: eventType,
        datasetKey: event.datasetKey,
        eventID: event.eventID
      })
        .then(coverage => {
          if (!cancelled) setTaxonomicCoverage(coverage);
        })
        .catch(() => {
          if (!cancelled) setTaxonomicCoverage(null);
        });
    } else {
      setTaxonomicCoverage(null);
    }

    return () => {
      cancelled = true;
    };
  }, [event]);

  if (loading || !data) {
    return <h3 style={{ paddingLeft: '10px' }}>Loading summary information...</h3>;
  }

  const summaryData = taxonomicCoverage ? {
    ...data,
    results: {
      ...data.results,
      occurrenceFacet: {
        ...data.results?.occurrenceFacet,
        ...taxonomicCoverage
      }
    }
  } : data;

  return <Summaries event={event}
                    setActiveEvent={setActiveEvent}
                    addToSearch={addToSearch}
                    addEventTypeToSearch={addEventTypeToSearch}
                    data={summaryData}
                    showAll={showAll}
                    setTab={setTab}
  />
};



const FACET_BREAKDOWN = `
query list($predicate1: Predicate, $predicate2: Predicate, $measurementDetailPredicate: Predicate, $offset: Int, $limit: Int){

  mofResults: eventSearch(predicate: $predicate2){
      facet {
        eventTypeHierarchyJoined {
          key
          count
          events { 
            facet {
              measurementOrFactTypes {
                key
                count
              }
            }          
          }
        }
      }
  }
  
  measurementResults: eventSearch(
      predicate:$measurementDetailPredicate,
      size: $limit, 
      from: $offset
      ) {
      documents(size: $limit) {
        results {
          datasetTitle
          datasetKey
          occurrenceCount
          eventTypeHierarchyJoined
          eventType {
            concept
          }
          measurementOrFacts {
            measurementID
            measurementType
            measurementValue
            measurementUnit
            measurementMethod
            measurementRemarks
            measurementDeterminedDate
          }        
        }
      } 
    }

  results: eventSearch(
    predicate:$predicate1,
    size: $limit, 
    from: $offset
    ) {
    documents(size: 1) {
      total
      results {
        datasetTitle
        datasetKey
        occurrenceCount
        eventType {
          concept
        }
        measurementOrFacts {
          measurementID
          measurementType
          measurementValue
          measurementUnit
        }        
      }
    }    
    facet {
      eventHierarchy {
        count
        key
      }
      eventHierarchyJoined {
        count
        key
      }
      eventTypeHierarchy {
        count
        key
      }
      eventTypeHierarchyJoined {
        count
        key
      }
      samplingProtocol {
        count
        key
      }
      measurementOrFactTypes {
        count
        key
      }
    }       
    occurrenceFacet {
      datasetKey {
        count
      }
      basisOfRecord {
        count
        key
      } 
      occurrenceStatus {
        count
        key
      }       
      month {
        count
        key
      }  
      year {
        count
        key
      }
      kingdom {
        count
        key
      }
      phylum {
        count
        key
      }               
      order {
        count
        key
      }     
      class {
        count
        key
      }    
      family {
        count
        key
      }
      genus {
        count
        key
      }    
      species {
        count
        key
      }            
      samplingProtocol {
        count
        key
      }  
      recordedBy {
        count      
        key
      }
      recordedById {
        count
        key
      }
      identifiedBy {
        count
        key
      }
      eventTypeHierarchy {
        key
      }  
      eventTypeHierarchyJoined {
        key
        count
      }                    
    }
  }
}
`;
