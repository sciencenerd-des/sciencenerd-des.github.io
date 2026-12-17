// Create a text parameter FolderPath ending in a directory separator.
// Load the result as Facts.
let
    Source = Csv.Document(File.Contents(FolderPath & "owid-energy.csv"), [Delimiter=",", Encoding=65001, QuoteStyle=QuoteStyle.Csv]),
    Headers = Table.PromoteHeaders(Source, [PromoteAllScalars=true]),
    Typed = Table.TransformColumnTypes(Headers, {{"region", type text}, {"country", type text}, {"decade", type text}, {"year", type text}, {"observations", type number}, {"gdp_bn", type number}, {"co2", type number}, {"renewables", type number}, {"nuclear", type number}}, "en-US")
in
    Typed
