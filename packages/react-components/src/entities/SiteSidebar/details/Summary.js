import React, {useContext, useEffect, useState} from 'react';
import ThemeContext from '../../../style/themes/ThemeContext';
import {useQuery} from "../../../dataManagement/api";
import {Summaries} from "./Summaries";
import BiocacheApi from "../../../dataManagement/biocache";

const biocacheApi = new BiocacheApi();

export function Summary({
  locationID,
  year,
  month,
  ...props
}) {
  const theme = useContext(ThemeContext);
  /**
   * GBIFClassification has been removed from ALA pipeline, we need to use the Biocache API to get the taxonomic coverage
   **/
  const[taxonomicCoverage, setTaxonomicCoverage] = useState(null);
  const [showAll, setShowAll] = useState(false);
  const { data, error, loading, load } = useQuery(FACET_BREAKDOWN, { lazyLoad: true });

  useEffect(() => {
    if (typeof locationID !== 'undefined') {

      const singlePredicate = {
          key:  "locationID", type: "equals", value: locationID
      }

      const predicateYear = {
        type: 'and',
        predicates: [
          { key:  "locationID", type: "equals", value: locationID},
          { key:  "year", type: "equals", value: year}
        ]
      }        

      const predicateYearMonth = {
        type: 'and',
        predicates: [
          { key:  "locationID", type: "equals", value: locationID},
          { key:  "year", type: "equals", value: year},
          { key:  "month", type: "equals", value: month}
        ]
      }      

      let predicate = singlePredicate;
      if (month >= 0){
        predicate = predicateYearMonth;
      } else if (year){
        predicate = predicateYear;
      }

      load({ keepDataWhileLoading: true, variables: { predicate, size: 0, from: 0 } });
    }
  }, [locationID, year, month]);

  useEffect(() => {
    let cancelled = false;

    if (typeof locationID !== 'undefined') {
      setTaxonomicCoverage(null);
      biocacheApi.collectTaxonomicCoverageForLocationID({
        locationID,
        year,
        month: month > 0 ? month : undefined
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
  }, [locationID, year, month]);

  const summaryData = data && taxonomicCoverage ? {
    ...data,
    results: {
      ...data.results,
      occurrenceFacet: {
        ...data.results?.occurrenceFacet,
        ...taxonomicCoverage
      }
    }
  } : data;


  if (loading || !data) {
    return <h2>Loading summary information for site...</h2>;
  }
  return <Summaries data={summaryData} showAll={showAll}  />
};

const FACET_BREAKDOWN = `
query list($predicate: Predicate, $offset: Int, $limit: Int){
  results: eventSearch(
    predicate: $predicate,
    size: $limit, 
    from: $offset
    ) {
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
    }
  }
}
`;
