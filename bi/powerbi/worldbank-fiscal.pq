// Create a text parameter FolderPath ending in a directory separator.
// Load the result as Facts.
let
    Source = Csv.Document(File.Contents(FolderPath & "worldbank-fiscal.csv"), [Delimiter=",", Encoding=65001, QuoteStyle=QuoteStyle.Csv]),
    Headers = Table.PromoteHeaders(Source, [PromoteAllScalars=true]),
    Typed = Table.TransformColumnTypes(Headers, {{"income", type text}, {"country", type text}, {"period", type text}, {"year", type text}, {"tax", type number}, {"tax_n", type number}, {"fiscal", type number}, {"fiscal_n", type number}, {"inflation", type number}, {"inflation_n", type number}, {"debt", type number}, {"debt_n", type number}, {"expense", type number}, {"expense_n", type number}}, "en-US")
in
    Typed
